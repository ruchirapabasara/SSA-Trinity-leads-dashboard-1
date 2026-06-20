import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildExport, type ExportFormat } from "@/lib/export-leads";
import { logActivity } from "@/lib/activity";
import type { Lead } from "@/lib/types";

/**
 * GET /api/export?format=csv|xlsx|json&projectId=...&filter=...&q=...
 * Exports the leads the caller can see (RLS-scoped), honouring the same
 * filters as the dashboard list.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "csv") as ExportFormat;
  const projectId = url.searchParams.get("projectId");
  const filter = url.searchParams.get("filter"); // future | due | a status
  const q = url.searchParams.get("q")?.trim();

  // RLS already restricts to leads the user may access.
  let query = supabase
    .from("leads")
    .select(
      projectId
        ? "*, lead_projects!inner(project_id)"
        : "*, lead_projects(project_id)",
    )
    .order("created_at", { ascending: false });

  if (projectId) {
    query = query.eq("lead_projects.project_id", projectId);
  }
  if (filter === "future") query = query.eq("in_future_database", true);
  if (filter === "due")
    query = query.lte("reminder_date", new Date().toISOString().slice(0, 10));
  if (filter && ["new", "contacted", "visited", "closed"].includes(filter)) {
    query = query.eq("status", filter);
  }
  if (q) {
    query = query.or(`account_name.ilike.%${q}%,whatsapp_number.ilike.%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const leads = (data ?? []) as unknown as Lead[];
  await logActivity(
    supabase,
    user.id,
    "export",
    `Exported ${leads.length} lead(s) as ${format.toUpperCase()}`,
  );
  const { body, contentType, extension } = buildExport(leads, format);

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(body as BodyInit, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="leads-${stamp}.${extension}"`,
    },
  });
}
