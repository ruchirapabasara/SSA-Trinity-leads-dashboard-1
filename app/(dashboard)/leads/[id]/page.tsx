import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Lead, Project } from "@/lib/types";
import LeadEditForm from "@/components/lead-edit-form";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile();
  const { id } = await params;
  const supabase = await createClient();

  const { data: lead } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .single();

  if (!lead) notFound();

  const { data: allProjects } = await supabase
    .from("projects")
    .select("*")
    .order("name");

  const { data: links } = await supabase
    .from("lead_projects")
    .select("project_id")
    .eq("lead_id", id);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/" className="text-sm text-brand hover:underline">
        ← Back to leads
      </Link>
      <LeadEditForm
        lead={lead as Lead}
        role={profile.role}
        allProjects={(allProjects ?? []) as Project[]}
        leadProjectIds={(links ?? []).map((l) => l.project_id)}
      />
    </div>
  );
}
