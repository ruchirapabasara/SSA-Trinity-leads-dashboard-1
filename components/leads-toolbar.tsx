"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Project } from "@/lib/types";
import ExportMenu from "./export-menu";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "future", label: "★ Future DB" },
  { key: "due", label: "Due today" },
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "visited", label: "Visited" },
  { key: "closed", label: "Closed" },
];

export default function LeadsToolbar({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const projectId = params.get("projectId") ?? "";
  const filter = params.get("filter") ?? "all";
  const q = params.get("q") ?? "";
  const [search, setSearch] = useState(q);

  function update(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    router.push(`/?${sp.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={projectId}
        onChange={(e) => update({ projectId: e.target.value })}
        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
      >
        <option value="">All projects</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => update({ filter: f.key === "all" ? "" : f.key })}
            className={`rounded-full px-3 py-1.5 text-sm ${
              filter === f.key || (f.key === "all" && filter === "all")
                ? "bg-brand text-white"
                : "border border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: search });
        }}
        className="flex flex-1 items-center gap-2"
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or number…"
          className="min-w-[180px] flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg bg-gray-800 px-3 py-2 text-sm font-medium text-white hover:bg-gray-700"
        >
          Search
        </button>
      </form>

      <ExportMenu projectId={projectId} filter={filter} q={q} />
    </div>
  );
}
