"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { canManageRoles } from "@/lib/rbac";
import { logActivity } from "@/lib/activity";
import type { Project, Role } from "@/lib/types";

export default function ProjectsManager({
  initialProjects,
  leadCounts,
  role,
}: {
  initialProjects: Project[];
  leadCounts: Record<string, number>;
  role: Role;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error: insErr } = await supabase.from("projects").insert({
      name: name.trim(),
      description: description.trim() || null,
      created_by: user?.id ?? null,
    });
    setBusy(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (user) {
      await logActivity(
        supabase,
        user.id,
        "project_create",
        `Created project "${name.trim()}"`,
      );
    }
    setName("");
    setDescription("");
    router.refresh();
  }

  async function deleteProject(id: string) {
    if (!confirm("Delete this project? Leads stay, but lose this project tag."))
      return;
    const { error: delErr } = await supabase
      .from("projects")
      .delete()
      .eq("id", id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Projects</h1>

      <form
        onSubmit={createProject}
        className="space-y-3 rounded-xl border border-gray-200 bg-white p-5"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          New project
        </h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Project name (e.g. Kadawatha Eldeniya)"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? "Creating…" : "Create project"}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {initialProjects.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">
            No projects yet.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {initialProjects.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between px-5 py-3"
              >
                <div>
                  <p className="font-medium text-gray-900">{p.name}</p>
                  {p.description && (
                    <p className="text-sm text-gray-500">{p.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                    {leadCounts[p.id] ?? 0} leads
                  </span>
                  {canManageRoles(role) && (
                    <button
                      onClick={() => deleteProject(p.id)}
                      className="text-sm text-red-500 hover:underline"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
