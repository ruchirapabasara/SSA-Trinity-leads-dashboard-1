import { createAdminClient } from "./supabase/server";
import { sendPushToUsers } from "./push";

type Admin = ReturnType<typeof createAdminClient>;

export type NotifyKind =
  | "info"
  | "import"
  | "lead_update"
  | "reminder"
  | "visit";

interface NotifyInput {
  recipients: string[]; // user ids
  title: string;
  body?: string;
  url?: string;
  kind: NotifyKind;
  leadId?: string | null;
  /** When set, dedup_key = `${dedupPrefix}:${userId}` so the same event is
   *  never inserted twice (e.g. the daily reminder cron running repeatedly). */
  dedupPrefix?: string;
}

/**
 * Resolve who should be notified about activity in the given projects:
 * every member of those projects, plus all admins/managers (who see all leads).
 */
export async function recipientsForProjects(
  admin: Admin,
  projectIds: string[],
  excludeUserId?: string,
): Promise<string[]> {
  const ids = new Set<string>();

  if (projectIds.length) {
    const { data: members } = await admin
      .from("project_members")
      .select("user_id")
      .in("project_id", projectIds);
    for (const m of members ?? []) ids.add(m.user_id);
  }

  const { data: staff } = await admin
    .from("profiles")
    .select("id")
    .in("role", ["admin", "manager"]);
  for (const s of staff ?? []) ids.add(s.id);

  if (excludeUserId) ids.delete(excludeUserId);
  return [...ids];
}

/** Resolve recipients for a single lead (via its project memberships). */
export async function recipientsForLead(
  admin: Admin,
  leadId: string,
  excludeUserId?: string,
): Promise<string[]> {
  const { data: links } = await admin
    .from("lead_projects")
    .select("project_id")
    .eq("lead_id", leadId);
  const projectIds = (links ?? []).map((l) => l.project_id);
  return recipientsForProjects(admin, projectIds, excludeUserId);
}

const KIND_FLAG: Record<NotifyKind, string | null> = {
  info: null, // always delivered
  import: "import_enabled",
  lead_update: "lead_update_enabled",
  reminder: "reminder_enabled",
  visit: "visit_enabled",
};

/**
 * Drops recipients who have switched this notification kind off in their
 * settings. Users without a settings row keep the defaults (everything on).
 */
async function filterBySettings(
  admin: Admin,
  userIds: string[],
  kind: NotifyKind,
): Promise<string[]> {
  const flag = KIND_FLAG[kind];
  if (!flag || userIds.length === 0) return userIds;

  const { data } = await admin
    .from("notification_settings")
    .select("*")
    .in("user_id", userIds);

  const disabled = new Set(
    (data ?? [])
      .filter((row) => (row as Record<string, unknown>)[flag] === false)
      .map((row) => (row as Record<string, unknown>).user_id as string),
  );
  return userIds.filter((id) => !disabled.has(id));
}

/**
 * Inserts in-app notification rows and fires web push. Best-effort: a push
 * failure does not affect the inserted rows.
 */
export async function notify(admin: Admin, input: NotifyInput): Promise<void> {
  const { title, body, url, kind, leadId, dedupPrefix } = input;
  const recipients = await filterBySettings(admin, input.recipients, kind);
  if (recipients.length === 0) return;

  const rows = recipients.map((user_id) => ({
    user_id,
    title,
    body: body ?? null,
    url: url ?? null,
    kind,
    lead_id: leadId ?? null,
    dedup_key: dedupPrefix ? `${dedupPrefix}:${user_id}` : null,
  }));

  // upsert with ignoreDuplicates so repeated cron runs don't double-insert.
  await admin
    .from("notifications")
    .upsert(rows, { onConflict: "dedup_key", ignoreDuplicates: true });

  await sendPushToUsers(recipients, { title, body, url, tag: dedupPrefix });
}
