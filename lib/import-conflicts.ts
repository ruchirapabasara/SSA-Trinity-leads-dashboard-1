import { createAdminClient } from "./supabase/server";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * For the given WhatsApp numbers, returns a map of number → existing lead id
 * where that lead is ALREADY linked to one of the target projects. Numbers not
 * in the map are new (to these projects).
 */
export async function detectConflicts(
  admin: Admin,
  numbers: string[],
  projectIds: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const unique = [...new Set(numbers.filter(Boolean))];
  if (unique.length === 0 || projectIds.length === 0) return result;

  // Candidate leads that share a number with the incoming rows.
  const { data: candidates } = await admin
    .from("leads")
    .select("id, whatsapp_number")
    .in("whatsapp_number", unique);
  if (!candidates || candidates.length === 0) return result;

  const candidateIds = candidates.map((c) => c.id);

  // Of those, which are linked to one of the target projects?
  const { data: links } = await admin
    .from("lead_projects")
    .select("lead_id")
    .in("project_id", projectIds)
    .in("lead_id", candidateIds);
  const linkedLeadIds = new Set((links ?? []).map((l) => l.lead_id));

  for (const c of candidates) {
    if (c.whatsapp_number && linkedLeadIds.has(c.id) && !result.has(c.whatsapp_number)) {
      result.set(c.whatsapp_number, c.id);
    }
  }
  return result;
}
