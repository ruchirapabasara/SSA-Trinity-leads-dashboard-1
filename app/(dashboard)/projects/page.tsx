import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canManageProjects } from "@/lib/rbac";
import type { Project } from "@/lib/types";
import ProjectsManager from "@/components/projects-manager";

export default async function ProjectsPage() {
  const profile = await requireProfile();
  if (!canManageProjects(profile.role)) redirect("/");

  const supabase = await createClient();
  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  // lead counts per project
  const { data: links } = await supabase
    .from("lead_projects")
    .select("project_id");
  const counts: Record<string, number> = {};
  for (const l of links ?? []) {
    counts[l.project_id] = (counts[l.project_id] ?? 0) + 1;
  }

  return (
    <ProjectsManager
      initialProjects={(projects ?? []) as Project[]}
      leadCounts={counts}
      role={profile.role}
    />
  );
}
