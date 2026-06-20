import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canImport } from "@/lib/rbac";
import type { Lead, Project } from "@/lib/types";
import UploadDropzone from "@/components/upload-dropzone";
import LeadsToolbar from "@/components/leads-toolbar";
import LeadsTable from "@/components/leads-table";

const STATUSES = ["new", "contacted", "visited", "closed"];

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string; filter?: string; q?: string }>;
}) {
  const profile = await requireProfile();
  const sp = await searchParams;
  const projectId = sp.projectId ?? "";
  const filter = sp.filter ?? "all";
  const q = sp.q?.trim() ?? "";

  const supabase = await createClient();

  const { data: projectData } = await supabase
    .from("projects")
    .select("*")
    .order("name");
  const projects = (projectData ?? []) as Project[];

  let query = supabase
    .from("leads")
    .select(
      projectId
        ? "*, lead_projects!inner(project_id)"
        : "*, lead_projects(project_id)",
    )
    .order("created_at", { ascending: false });

  if (projectId) query = query.eq("lead_projects.project_id", projectId);
  if (filter === "future") query = query.eq("in_future_database", true);
  if (filter === "due")
    query = query.lte("reminder_date", new Date().toISOString().slice(0, 10));
  if (STATUSES.includes(filter)) query = query.eq("status", filter);
  if (q)
    query = query.or(
      `account_name.ilike.%${q}%,whatsapp_number.ilike.%${q}%`,
    );

  const { data: leadData } = await query;
  const leads = (leadData ?? []) as unknown as Lead[];

  const today = new Date().toISOString().slice(0, 10);
  const dueToday = leads.filter(
    (l) => l.reminder_date && l.reminder_date <= today,
  ).length;
  const futureCount = leads.filter((l) => l.in_future_database).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Leads</h1>
          <p className="text-sm text-gray-500">
            {leads.length} lead(s)
            {dueToday > 0 && (
              <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                {dueToday} reminder(s) due
              </span>
            )}
            {futureCount > 0 && (
              <span className="ml-2 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-dark">
                {futureCount} in future DB
              </span>
            )}
          </p>
        </div>
      </div>

      {canImport(profile.role) && <UploadDropzone projects={projects} />}

      <LeadsToolbar projects={projects} />

      <LeadsTable leads={leads} />
    </div>
  );
}
