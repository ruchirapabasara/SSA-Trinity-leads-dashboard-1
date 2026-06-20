import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { notify } from "@/lib/notify";
import { DEFAULT_SETTINGS, type NotificationSettings } from "@/lib/types";

/**
 * Hourly job (Vercel Cron). For each user it computes their local date/hour
 * from their timezone and, when the local hour matches their chosen time,
 * notifies them of reminders/visits that fall on (today + their lead-time).
 *
 * Runs hourly so users can pick any hour — hourly crons need a Vercel Pro plan;
 * on Hobby (daily only) it still works but fires at one fixed hour.
 *
 * Protected by CRON_SECRET (Vercel sends it as a Bearer token automatically).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();

  const { data: profiles } = await admin.from("profiles").select("id, role");
  const { data: settingsRows } = await admin
    .from("notification_settings")
    .select("*");
  const { data: memberships } = await admin
    .from("project_members")
    .select("user_id, project_id");

  const settingsByUser = new Map<string, NotificationSettings>();
  for (const s of settingsRows ?? [])
    settingsByUser.set(s.user_id, s as NotificationSettings);

  const projectsByUser = new Map<string, string[]>();
  for (const m of memberships ?? []) {
    const arr = projectsByUser.get(m.user_id) ?? [];
    arr.push(m.project_id);
    projectsByUser.set(m.user_id, arr);
  }

  let sent = 0;

  for (const profile of profiles ?? []) {
    const s = settingsByUser.get(profile.id) ?? {
      user_id: profile.id,
      updated_at: "",
      ...DEFAULT_SETTINGS,
    };
    const { date: localDate, hour: localHour } = localDateHour(now, s.timezone);
    const isStaff = profile.role === "admin" || profile.role === "manager";
    const projectIds = projectsByUser.get(profile.id) ?? [];

    // ---- Reminders ----
    if (s.reminder_enabled && localHour === s.reminder_hour) {
      const target = addDays(localDate, s.reminder_lead_days);
      const leads = await leadsOnDate(
        admin,
        "reminder_date",
        target,
        isStaff,
        projectIds,
      );
      for (const lead of leads) {
        await notify(admin, {
          recipients: [profile.id],
          title: `Reminder: ${leadName(lead)}`,
          body:
            s.reminder_lead_days === 0
              ? "Reminder is due today."
              : `Reminder due in ${s.reminder_lead_days} day(s) (${target}).`,
          url: `/leads/${lead.id}`,
          kind: "reminder",
          leadId: lead.id,
          dedupPrefix: `reminder:${lead.id}:${target}`,
        });
        sent++;
      }
    }

    // ---- Visits ----
    if (s.visit_enabled && localHour === s.visit_hour) {
      const target = addDays(localDate, s.visit_lead_days);
      const leads = await leadsOnDate(
        admin,
        "visit_day",
        target,
        isStaff,
        projectIds,
      );
      for (const lead of leads) {
        await notify(admin, {
          recipients: [profile.id],
          title: `Visit: ${leadName(lead)}`,
          body:
            s.visit_lead_days === 0
              ? "Customer visit is today."
              : `Customer visit in ${s.visit_lead_days} day(s) (${target}).`,
          url: `/leads/${lead.id}`,
          kind: "visit",
          leadId: lead.id,
          dedupPrefix: `visit:${lead.id}:${target}`,
        });
        sent++;
      }
    }
  }

  return NextResponse.json({ ok: true, eventsNotified: sent });
}

interface LeadRow {
  id: string;
  account_name: string | null;
  whatsapp_number: string | null;
}

function leadName(lead: LeadRow): string {
  return lead.account_name || lead.whatsapp_number || "A lead";
}

/** Leads with `field` == date that the given user is allowed to see. */
async function leadsOnDate(
  admin: ReturnType<typeof createAdminClient>,
  field: "reminder_date" | "visit_day",
  date: string,
  isStaff: boolean,
  projectIds: string[],
): Promise<LeadRow[]> {
  if (isStaff) {
    const { data } = await admin
      .from("leads")
      .select("id, account_name, whatsapp_number")
      .eq(field, date);
    return (data ?? []) as LeadRow[];
  }
  if (projectIds.length === 0) return [];
  const { data } = await admin
    .from("leads")
    .select("id, account_name, whatsapp_number, lead_projects!inner(project_id)")
    .eq(field, date)
    .in("lead_projects.project_id", projectIds);
  return (data ?? []) as unknown as LeadRow[];
}

/** Current local date (YYYY-MM-DD) and hour (0-23) in the given IANA timezone. */
function localDateHour(now: Date, timezone: string): { date: string; hour: number } {
  let tz = timezone;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return {
      date: `${get("year")}-${get("month")}-${get("day")}`,
      hour: Number(get("hour")),
    };
  } catch {
    // Unknown timezone → fall back to UTC.
    tz = "UTC";
    return {
      date: now.toISOString().slice(0, 10),
      hour: now.getUTCHours(),
    };
  }
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}
