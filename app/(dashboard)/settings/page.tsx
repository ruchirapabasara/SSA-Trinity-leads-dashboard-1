import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, type NotificationSettings } from "@/lib/types";
import SettingsForm from "@/components/settings-form";

export default async function SettingsPage() {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notification_settings")
    .select("*")
    .eq("user_id", profile.id)
    .maybeSingle();

  const settings: NotificationSettings = data ?? {
    user_id: profile.id,
    updated_at: new Date().toISOString(),
    ...DEFAULT_SETTINGS,
  };

  return <SettingsForm initial={settings} />;
}
