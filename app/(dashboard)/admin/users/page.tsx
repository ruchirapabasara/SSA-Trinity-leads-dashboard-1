import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canManageUsers } from "@/lib/rbac";
import type { Profile, Project } from "@/lib/types";
import UsersManager from "@/components/users-manager";

export default async function UsersPage() {
  const profile = await requireProfile();
  if (!canManageUsers(profile.role)) redirect("/");

  const supabase = await createClient();
  const { data: users } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .order("name");

  return (
    <UsersManager
      users={(users ?? []) as Profile[]}
      projects={(projects ?? []) as Project[]}
      role={profile.role}
    />
  );
}
