"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseFile } from "@/lib/parse-import";
import type { ConflictMode, ParsedLead, Project } from "@/lib/types";

interface Preview {
  total: number;
  conflicts: number;
  newCount: number;
  samples: string[];
}

export default function UploadDropzone({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [parsed, setParsed] = useState<ParsedLead[] | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleProject(id: string) {
    setSelectedProjects((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  function reset() {
    setParsed(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleFile(file: File) {
    setError(null);
    setMessage(null);
    if (selectedProjects.length === 0) {
      setError("Pick at least one project to import into.");
      return;
    }
    setBusy(true);
    try {
      const leads = await parseFile(file);
      if (leads.length === 0) {
        setError("No valid leads found in that file.");
        return;
      }
      const res = await fetch("/api/import/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leads, projectIds: selectedProjects }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not read the file.");
        return;
      }
      setParsed(leads);
      // No conflicts → import straight away as new leads.
      if (data.conflicts === 0) {
        await commit(leads, "keepboth");
      } else {
        setPreview(data as Preview);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setBusy(false);
    }
  }

  async function commit(leads: ParsedLead[], mode: ConflictMode) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leads,
          projectIds: selectedProjects,
          conflictMode: mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Import failed.");
        return;
      }
      const parts = [`Imported ${data.inserted} new lead(s)`];
      if (data.updated) parts.push(`updated ${data.updated}`);
      if (data.skipped) parts.push(`skipped ${data.skipped}`);
      setMessage(parts.join(", ") + ".");
      reset();
      router.refresh();
    } catch {
      setError("Import failed.");
    } finally {
      setBusy(false);
    }
  }

  if (projects.length === 0) {
    return (
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
        Create a project first, then you can import leads into it.
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-gray-800"
      >
        <span>📥 Import leads (CSV / JSON / XLSX)</span>
        <span className="text-gray-400">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-gray-100 px-4 py-4">
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
              Import into project(s)
            </p>
            <div className="flex flex-wrap gap-2">
              {projects.map((p) => (
                <label
                  key={p.id}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${
                    selectedProjects.includes(p.id)
                      ? "border-brand bg-brand/10 text-brand-dark"
                      : "border-gray-300 text-gray-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={selectedProjects.includes(p.id)}
                    onChange={() => toggleProject(p.id)}
                  />
                  {p.name}
                </label>
              ))}
            </div>
          </div>

          {!preview && (
            <div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.json,.xlsx,.xls"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
                className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-brand-dark"
              />
            </div>
          )}

          {busy && <p className="text-sm text-gray-500">Working…</p>}

          {preview && parsed && (
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-sm text-amber-800">
                <strong>{preview.newCount}</strong> new and{" "}
                <strong>{preview.conflicts}</strong> already in the project
                {preview.samples.length > 0 && (
                  <span className="text-amber-700">
                    {" "}
                    (e.g. {preview.samples.join(", ")})
                  </span>
                )}
                . How should existing ones be handled?
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => commit(parsed, "overwrite")}
                  disabled={busy}
                  className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
                >
                  Overwrite existing
                </button>
                <button
                  onClick={() => commit(parsed, "skip")}
                  disabled={busy}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                >
                  Skip existing
                </button>
                <button
                  onClick={() => commit(parsed, "keepboth")}
                  disabled={busy}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                >
                  Add all as new
                </button>
                <button
                  onClick={reset}
                  disabled={busy}
                  className="rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:underline"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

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
        </div>
      )}
    </div>
  );
}
