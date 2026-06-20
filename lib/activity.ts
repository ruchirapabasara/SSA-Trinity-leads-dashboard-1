import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Records a user action in activity_log. Works with either the browser client
 * (RLS lets a user insert their own rows) or the service-role admin client.
 * Best-effort — logging failures never block the underlying action.
 */
export async function logActivity(
  client: SupabaseClient,
  userId: string,
  action: string,
  detail?: string | null,
  leadId?: string | null,
): Promise<void> {
  try {
    await client.from("activity_log").insert({
      user_id: userId,
      action,
      detail: detail ?? null,
      lead_id: leadId ?? null,
    });
  } catch {
    // ignore
  }
}
