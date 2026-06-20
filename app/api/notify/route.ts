import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { notify, recipientsForLead } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

/**
 * Fires a "lead updated" notification to everyone with access to the lead
 * (except the user who made the change). Called by the lead edit form after a
 * successful save. The caller can only target leads they can access.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const leadId: string | undefined = body?.leadId;
  if (!leadId) {
    return NextResponse.json({ error: "leadId required" }, { status: 400 });
  }

  // Confirm the caller can actually see this lead (RLS-scoped read).
  const { data: lead } = await supabase
    .from("leads")
    .select("id, account_name, whatsapp_number, status")
    .eq("id", leadId)
    .single();
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const admin = createAdminClient();
  const recipients = await recipientsForLead(admin, leadId, user.id);

  const name = lead.account_name || lead.whatsapp_number || "A lead";
  const statusChanged: boolean = !!body?.statusChanged;

  await logActivity(
    supabase,
    user.id,
    "lead_update",
    statusChanged ? `Set ${name} to ${lead.status}` : `Updated ${name}`,
    leadId,
  );

  await notify(admin, {
    recipients,
    title: statusChanged
      ? `${name} → ${lead.status}`
      : `${name} updated`,
    body: statusChanged
      ? `Status changed to ${lead.status}.`
      : "Lead details were updated.",
    url: `/leads/${leadId}`,
    kind: "lead_update",
    leadId,
  });

  return NextResponse.json({ ok: true, notified: recipients.length });
}
