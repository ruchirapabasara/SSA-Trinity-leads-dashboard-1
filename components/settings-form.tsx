"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { NotificationSettings } from "@/lib/types";

const COMMON_TZ = [
  "Asia/Colombo",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "UTC",
];

function hourLabel(h: number): string {
  const ampm = h < 12 ? "AM" : "PM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:00 ${ampm}`;
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-800">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-brand"
      />
      {label}
    </label>
  );
}

export default function SettingsForm({
  initial,
}: {
  initial: NotificationSettings;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Offer the browser's timezone too, if not already in the list.
  const browserTz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "";
  const tzOptions = COMMON_TZ.includes(browserTz)
    ? COMMON_TZ
    : [browserTz, ...COMMON_TZ].filter(Boolean);

  function set<K extends keyof NotificationSettings>(
    key: K,
    value: NotificationSettings[K],
  ) {
    setS((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    const { error: upErr } = await supabase
      .from("notification_settings")
      .upsert(
        {
          user_id: s.user_id,
          timezone: s.timezone,
          reminder_enabled: s.reminder_enabled,
          reminder_lead_days: s.reminder_lead_days,
          reminder_hour: s.reminder_hour,
          visit_enabled: s.visit_enabled,
          visit_lead_days: s.visit_lead_days,
          visit_hour: s.visit_hour,
          import_enabled: s.import_enabled,
          lead_update_enabled: s.lead_update_enabled,
        },
        { onConflict: "user_id" },
      );
    setSaving(false);
    if (upErr) {
      setError(upErr.message);
      return;
    }
    setMessage("Settings saved.");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          Notification settings
        </h1>
        <p className="text-sm text-gray-500">
          These apply to your account on every device.
        </p>
      </div>

      {/* Timezone */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <label className="block">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
            Your timezone
          </span>
          <select
            value={s.timezone}
            onChange={(e) => set("timezone", e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            {tzOptions.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-1 text-xs text-gray-400">
          Times below are interpreted in this timezone.
        </p>
      </div>

      {/* Reminders */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
        <Toggle
          checked={s.reminder_enabled}
          onChange={(v) => set("reminder_enabled", v)}
          label="Reminder notifications"
        />
        {s.reminder_enabled && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">
                Notify how many days before
              </span>
              <select
                value={s.reminder_lead_days}
                onChange={(e) =>
                  set("reminder_lead_days", Number(e.target.value))
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                {[0, 1, 2, 3, 5, 7, 14].map((d) => (
                  <option key={d} value={d}>
                    {d === 0 ? "On the day" : `${d} day(s) before`}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">
                Time of day
              </span>
              <select
                value={s.reminder_hour}
                onChange={(e) => set("reminder_hour", Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {/* Visits */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
        <Toggle
          checked={s.visit_enabled}
          onChange={(v) => set("visit_enabled", v)}
          label="Customer visit notifications"
        />
        {s.visit_enabled && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">
                Notify how many days before
              </span>
              <select
                value={s.visit_lead_days}
                onChange={(e) => set("visit_lead_days", Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                {[0, 1, 2, 3, 5, 7, 14].map((d) => (
                  <option key={d} value={d}>
                    {d === 0 ? "On the day" : `${d} day(s) before`}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-gray-500">
                Time of day
              </span>
              <select
                value={s.visit_hour}
                onChange={(e) => set("visit_hour", Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {/* Event-based */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
          Instant notifications
        </p>
        <Toggle
          checked={s.import_enabled}
          onChange={(v) => set("import_enabled", v)}
          label="When new leads are imported"
        />
        <Toggle
          checked={s.lead_update_enabled}
          onChange={(v) => set("lead_update_enabled", v)}
          label="When a lead is updated"
        />
        <p className="text-xs text-gray-400">
          These are sent the moment the event happens, so they have no time
          setting.
        </p>
      </div>

      {message && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        onClick={save}
        disabled={saving}
        className="rounded-lg bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save settings"}
      </button>
    </div>
  );
}
