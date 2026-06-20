import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

async function getCaller() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .single();
  return profile as { id: string; role: Role } | null;
}

/** Create a new user (admin: any role; manager: agents only). */
export async function POST(request: Request) {
  const caller = await getCaller();
  if (!caller) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (caller.role !== "admin" && caller.role !== "manager") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.email || !body?.password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 },
    );
  }

  let role: Role = body.role ?? "agent";
  if (caller.role === "manager") role = "agent"; // managers can only create agents
  const projectIds: string[] = Array.isArray(body.projectIds)
    ? body.projectIds
    : [];

  const admin = createAdminClient();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: body.email,
    password: body.password,
    email_confirm: true,
    user_metadata: { full_name: body.full_name ?? body.email, role },
  });

  if (error || !created.user) {
    return NextResponse.json(
      { error: error?.message ?? "Could not create user." },
      { status: 500 },
    );
  }

  // Ensure the profile reflects the requested role (trigger sets it from
  // metadata, but enforce it here too).
  await admin
    .from("profiles")
    .update({ role, full_name: body.full_name ?? body.email })
    .eq("id", created.user.id);

  if (projectIds.length) {
    await admin.from("project_members").upsert(
      projectIds.map((project_id) => ({
        project_id,
        user_id: created.user!.id,
      })),
      { onConflict: "project_id,user_id", ignoreDuplicates: true },
    );
  }

  return NextResponse.json({ id: created.user.id });
}

/** Update a user's role (admin only). */
export async function PATCH(request: Request) {
  const caller = await getCaller();
  if (!caller || caller.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body?.userId || !body?.role) {
    return NextResponse.json(
      { error: "userId and role are required." },
      { status: 400 },
    );
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ role: body.role as Role })
    .eq("id", body.userId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
