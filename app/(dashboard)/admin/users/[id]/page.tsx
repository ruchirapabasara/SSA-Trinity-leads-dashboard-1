import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canManageUsers, roleLabel } from "@/lib/rbac";
import type { ActivityEntry, Profile } from "@/lib/types";

const ACTION_LABEL: Record<string, string> = {
  login: "🔑 Signed in",
  lead_update: "✏️ Updated a lead",
  lead_create: "➕ Created a lead",
  import: "📥 Imported leads",
  export: "⬇️ Exported leads",
  project_create: "📁 Created a project",
};

function fmt(iso: string): string {
  return new Date(iso).toLocaleString();
}

interface ProjectStat {
  id: string;
  name: string;
  total: number;
  byStatus: Record<string, number>;
  due: number;
  future: number;
}

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await requireProfile();
  if (!canManageUsers(me.role)) redirect("/");
  const { id } = await params;
  const supabase = await createClient();

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!profileData) notFound();
  const profile = profileData as Profile;

  // ---- Activity timeline (recent) ----
  const { data: activityData } = await supabase
    .from("activity_log")
    .select("*")
    .eq("user_id", id)
    .order("created_at", { ascending: false })
    .limit(100);
  const activity = (activityData ?? []) as ActivityEntry[];

  // ---- Summary counts ----
  const { count: totalLogins } = await supabase
    .from("activity_log")
    .select("*", { count: "exact", head: true })
    .eq("user_id", id)
    .eq("action", "login");

  const { data: lastLoginRow } = await supabase
    .from("activity_log")
    .select("created_at")
    .eq("user_id", id)
    .eq("action", "login")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: touchedRows } = await supabase
    .from("activity_log")
    .select("lead_id")
    .eq("user_id", id)
    .not("lead_id", "is", null);
  const leadsTouched = new Set((touchedRows ?? []).map((r) => r.lead_id)).size;

  // ---- Projects + main points ----
  const { data: memberRows } = await supabase
    .from("project_members")
    .select("project_id")
    .eq("user_id", id);
  const projectIds = (memberRows ?? []).map((m) => m.project_id);

  const stats: ProjectStat[] = [];
  if (projectIds.length) {
    const { data: projects } = await supabase
      .from("projects")
      .select("id, name")
      .in("id", projectIds);
    const { data: links } = await supabase
      .from("lead_projects")
      .select("project_id, leads(status, reminder_date, in_future_database)")
      .in("project_id", projectIds);

    const today = new Date().toISOString().slice(0, 10);
    const map = new Map<string, ProjectStat>();
    for (const p of projects ?? [])
      map.set(p.id, {
        id: p.id,
        name: p.name,
        total: 0,
        byStatus: {},
        due: 0,
        future: 0,
      });

    for (const row of links ?? []) {
      const stat = map.get(row.project_id);
      const lead = row.leads as unknown as {
        status: string;
        reminder_date: string | null;
        in_future_database: boolean;
      } | null;
      if (!stat || !lead) continue;
      stat.total++;
      stat.byStatus[lead.status] = (stat.byStatus[lead.status] ?? 0) + 1;
      if (lead.reminder_date && lead.reminder_date <= today) stat.due++;
      if (lead.in_future_database) stat.future++;
    }
    stats.push(...map.values());
  }

  return (
    <div className="space-y-5">
      <Link href="/admin/users" className="text-sm text-brand hover:underline">
        ← Back to users
      </Link>

      {/* Header / summary */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              {profile.full_name ?? "(no name)"}
            </h1>
            <span className="text-sm text-gray-500">
              {roleLabel(profile.role)}
            </span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Last login" value={lastLoginRow ? fmt(lastLoginRow.created_at) : "Never"} />
          <Stat label="Total logins" value={String(totalLogins ?? 0)} />
          <Stat label="Projects" value={String(projectIds.length)} />
          <Stat label="Leads touched" value={String(leadsTouched)} />
        </div>
      </div>

      {/* Projects + main points */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
          Projects &amp; main points
        </h2>
        {stats.length === 0 ? (
          <p className="text-sm text-gray-400">
            Not assigned to any projects.
          </p>
        ) : (
          <div className="space-y-3">
            {stats.map((s) => (
              <div
                key={s.id}
                className="rounded-lg border border-gray-100 p-3"
              >
                <p className="font-medium text-gray-900">{s.name}</p>
                <div className="mt-1 flex flex-wrap gap-2 text-xs">
                  <Pill>{s.total} leads</Pill>
                  {Object.entries(s.byStatus).map(([st, n]) => (
                    <Pill key={st}>
                      {n} {st}
                    </Pill>
                  ))}
                  {s.due > 0 && <Pill tone="red">{s.due} due</Pill>}
                  {s.future > 0 && <Pill tone="brand">{s.future} future DB</Pill>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity log */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
          Activity log
        </h2>
        {activity.length === 0 ? (
          <p className="text-sm text-gray-400">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {activity.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="text-gray-800">
                  {ACTION_LABEL[a.action] ?? a.action}
                  {a.detail && (
                    <span className="text-gray-500"> — {a.detail}</span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-gray-400">
                  {fmt(a.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-50 p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-gray-900">{value}</p>
    </div>
  );
}

function Pill({
  children,
  tone = "gray",
}: {
  children: React.ReactNode;
  tone?: "gray" | "red" | "brand";
}) {
  const tones = {
    gray: "bg-gray-100 text-gray-600",
    red: "bg-red-100 text-red-700",
    brand: "bg-brand/10 text-brand-dark",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 ${tones[tone]}`}>{children}</span>
  );
}
