import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { detectConflicts } from "@/lib/import-conflicts";
import { notify, recipientsForProjects } from "@/lib/notify";
import { logActivity } from "@/lib/activity";
import type { ParsedLead, ConflictMode } from "@/lib/types";

interface ImportBody {
  leads: ParsedLead[];
  projectIds: string[];
  conflictMode: ConflictMode; // overwrite | skip | keepboth
}

const IMPORT_FIELDS: (keyof ParsedLead)[] = [
  "account_name",
  "whatsapp_number",
  "chat_id",
  "chat_start_date",
  "chat_start_time",
  "first_text_message",
  "last_text_message",
  "exported_at",
];

function cleanExportedAt(lead: ParsedLead): ParsedLead {
  if (lead.exported_at && isNaN(Date.parse(lead.exported_at))) {
    return { ...lead, exported_at: null };
  }
  return lead;
}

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
    return NextResponse.json(
      { error: "Only managers and admins can import leads." },
      { status: 403 },
    );
  }

  let body: ImportBody;
  try {
    body = (await request.json()) as ImportBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { leads = [], projectIds = [], conflictMode = "keepboth" } = body;
  if (!Array.isArray(leads) || leads.length === 0) {
    return NextResponse.json({ error: "No leads to import." }, { status: 400 });
  }
  if (!Array.isArray(projectIds) || projectIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one project to import into." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const numbers = leads
    .map((l) => l.whatsapp_number)
    .filter((n): n is string => !!n);
  const conflicts = await detectConflicts(admin, numbers, projectIds);

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const newLeadIds: string[] = [];
  const toInsert: ParsedLead[] = [];

  for (const raw of leads) {
    const lead = cleanExportedAt(raw);
    const existingId =
      lead.whatsapp_number && conflicts.has(lead.whatsapp_number)
        ? conflicts.get(lead.whatsapp_number)
        : undefined;

    if (existingId) {
      if (conflictMode === "skip") {
        skipped++;
        continue;
      }
      if (conflictMode === "overwrite") {
        const patch: Record<string, unknown> = {};
        for (const f of IMPORT_FIELDS) if (lead[f]) patch[f] = lead[f];
        await admin.from("leads").update(patch).eq("id", existingId);
        await linkLeadToProjects(admin, existingId, projectIds);
        updated++;
        continue;
      }
      // keepboth → fall through to insert as a new lead
    }
    toInsert.push(lead);
  }

  if (toInsert.length) {
    const { data: insertedRows, error } = await admin
      .from("leads")
      .insert(toInsert)
      .select("id");
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    for (const row of insertedRows ?? []) {
      newLeadIds.push(row.id);
      inserted++;
    }
  }

  for (const id of newLeadIds) {
    await linkLeadToProjects(admin, id, projectIds);
  }

  await logActivity(
    admin,
    user.id,
    "import",
    `Imported ${inserted} new, updated ${updated}, skipped ${skipped} (${conflictMode})`,
  );

  // Notify project members + managers/admins about the new leads.
  if (inserted > 0) {
    const recipients = await recipientsForProjects(admin, projectIds, user.id);
    await notify(admin, {
      recipients,
      title: `${inserted} new lead(s) imported`,
      body: "New WhatsApp leads were added to your project.",
      url: "/",
      kind: "import",
    });
  }

  return NextResponse.json({ inserted, updated, skipped, total: leads.length });
}

async function linkLeadToProjects(
  admin: ReturnType<typeof createAdminClient>,
  leadId: string,
  projectIds: string[],
) {
  const rows = projectIds.map((project_id) => ({
    lead_id: leadId,
    project_id,
  }));
  await admin.from("lead_projects").upsert(rows, {
    onConflict: "lead_id,project_id",
    ignoreDuplicates: true,
  });
}
