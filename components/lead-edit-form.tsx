"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { canManageProjects, canDeleteLeads } from "@/lib/rbac";
import { LEAD_STATUSES, type Lead, type Project, type Role } from "@/lib/types";
import BuyingPotentialSlider from "./buying-potential-slider";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand";

export default function LeadEditForm({
  lead,
  role,
  allProjects,
  leadProjectIds,
}: {
  lead: Lead;
  role: Role;
  allProjects: Project[];
  leadProjectIds: string[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [form, setForm] = useState({
    account_name: lead.account_name ?? "",
    whatsapp_number: lead.whatsapp_number ?? "",
    status: lead.status,
    buying_potential: lead.buying_potential,
    in_future_database: lead.in_future_database,
    visit_day: lead.visit_day ?? "",
    reminder_date: lead.reminder_date ?? "",
    note_date: lead.note_date ?? "",
    special_note: lead.special_note ?? "",
  });
  const [projectIds, setProjectIds] = useState<string[]>(leadProjectIds);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEditProjects = canManageProjects(role);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleProject(id: string) {
    setProjectIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);

    const patch = {
      account_name: form.account_name || null,
      whatsapp_number: form.whatsapp_number || null,
      status: form.status,
      buying_potential: form.buying_potential,
      in_future_database: form.in_future_database,
      visit_day: form.visit_day || null,
      reminder_date: form.reminder_date || null,
      note_date: form.note_date || null,
      special_note: form.special_note || null,
    };

    const { error: updErr } = await supabase
      .from("leads")
      .update(patch)
      .eq("id", lead.id);

    if (updErr) {
      setError(updErr.message);
      setSaving(false);
      return;
    }

    if (canEditProjects) {
      const toAdd = projectIds.filter((p) => !leadProjectIds.includes(p));
      const toRemove = leadProjectIds.filter((p) => !projectIds.includes(p));
      if (toAdd.length) {
        await supabase
          .from("lead_projects")
          .insert(toAdd.map((project_id) => ({ lead_id: lead.id, project_id })));
      }
      if (toRemove.length) {
        await supabase
          .from("lead_projects")
          .delete()
          .eq("lead_id", lead.id)
          .in("project_id", toRemove);
      }
    }

    // Fire a notification to others with access to this lead (best-effort).
    const statusChanged = form.status !== lead.status;
    fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId: lead.id, statusChanged }),
    }).catch(() => {});

    setSaving(false);
    setMessage("Saved.");
    router.refresh();
  }

  async function remove() {
    if (!confirm("Delete this lead permanently?")) return;
    const { error: delErr } = await supabase
      .from("leads")
      .delete()
      .eq("id", lead.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h1 className="text-xl font-semibold text-gray-900">
          {form.account_name || form.whatsapp_number || "Lead"}
        </h1>
        <p className="text-sm text-gray-500">{form.whatsapp_number}</p>
      </div>

      {/* Sales tracking */}
      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Sales tracking
        </h2>

        <BuyingPotentialSlider
          value={form.buying_potential}
          onChange={(v) => set("buying_potential", v)}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Status">
            <select
              value={form.status}
              onChange={(e) =>
                set("status", e.target.value as typeof form.status)
              }
              className={inputClass}
            >
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Customer visit day">
            <input
              type="date"
              value={form.visit_day}
              onChange={(e) => set("visit_day", e.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label="Reminder date">
            <input
              type="date"
              value={form.reminder_date}
              onChange={(e) => set("reminder_date", e.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label="Date">
            <input
              type="date"
              value={form.note_date}
              onChange={(e) => set("note_date", e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Special note">
          <textarea
            value={form.special_note}
            onChange={(e) => set("special_note", e.target.value)}
            rows={3}
            className={inputClass}
            placeholder="Notes about this customer…"
          />
        </Field>

        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.in_future_database}
            onChange={(e) => set("in_future_database", e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          Add to future database
        </label>
      </div>

      {/* Contact details */}
      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Contact details
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input
              value={form.account_name}
              onChange={(e) => set("account_name", e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="WhatsApp number">
            <input
              value={form.whatsapp_number}
              onChange={(e) => set("whatsapp_number", e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
      </div>

      {/* Projects */}
      {allProjects.length > 0 && (
        <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
            Projects
          </h2>
          <div className="flex flex-wrap gap-2">
            {allProjects.map((p) => {
              const active = projectIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!canEditProjects}
                  onClick={() => canEditProjects && toggleProject(p.id)}
                  className={`rounded-full border px-3 py-1 text-sm ${
                    active
                      ? "border-brand bg-brand/10 text-brand-dark"
                      : "border-gray-300 text-gray-500"
                  } ${canEditProjects ? "cursor-pointer" : "cursor-default opacity-80"}`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          {!canEditProjects && (
            <p className="text-xs text-gray-400">
              Only managers and admins can change project assignment.
            </p>
          )}
        </div>
      )}

      {/* Conversation (read-only) */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Conversation
        </h2>
        <ReadOnly label="First message" value={lead.first_text_message} />
        <ReadOnly label="Last message" value={lead.last_text_message} />
        <div className="grid grid-cols-2 gap-4 text-xs text-gray-400">
          <span>Chat start: {lead.chat_start_date ?? "—"} {lead.chat_start_time ?? ""}</span>
          <span>Exported: {lead.exported_at ?? "—"}</span>
        </div>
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

      <div className="flex items-center justify-between">
        <button
          onClick={save}
          disabled={saving}
          className="rounded-lg bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        {canDeleteLeads(role) && (
          <button
            onClick={remove}
            className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Delete lead
          </button>
        )}
      </div>
    </div>
  );
}

function ReadOnly({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </span>
      <p className="whitespace-pre-wrap rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
        {value || "—"}
      </p>
    </div>
  );
}
