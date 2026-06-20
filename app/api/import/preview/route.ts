import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { detectConflicts } from "@/lib/import-conflicts";
import type { ParsedLead } from "@/lib/types";

/**
 * Inspects a parsed file against the target projects and reports how many rows
 * are new vs. already present (by WhatsApp number), so the UI can ask the user
 * how to handle conflicts before committing the import.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!profile || (profile.role !== "admin" && profile.role !== "manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const leads: ParsedLead[] = body?.leads ?? [];
  const projectIds: string[] = body?.projectIds ?? [];
  if (leads.length === 0 || projectIds.length === 0) {
    return NextResponse.json(
      { error: "leads and projectIds are required" },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const numbers = leads
    .map((l) => l.whatsapp_number)
    .filter((n): n is string => !!n);
  const conflicts = await detectConflicts(admin, numbers, projectIds);

  let conflictCount = 0;
  const samples: string[] = [];
  for (const l of leads) {
    if (l.whatsapp_number && conflicts.has(l.whatsapp_number)) {
      conflictCount++;
      if (samples.length < 5)
        samples.push(l.account_name || l.whatsapp_number);
    }
  }

  return NextResponse.json({
    total: leads.length,
    conflicts: conflictCount,
    newCount: leads.length - conflictCount,
    samples,
  });
}
