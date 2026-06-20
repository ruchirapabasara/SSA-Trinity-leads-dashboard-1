"use client";

import { useState } from "react";

interface ExportMenuProps {
  projectId: string;
  filter: string;
  q: string;
}

export default function ExportMenu({ projectId, filter, q }: ExportMenuProps) {
  const [open, setOpen] = useState(false);

  function href(format: string) {
    const params = new URLSearchParams({ format });
    if (projectId) params.set("projectId", projectId);
    if (filter && filter !== "all") params.set("filter", filter);
    if (q) params.set("q", q);
    return `/api/export?${params.toString()}`;
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        ⬇ Export
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-20 mt-1 w-32 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
            {(["csv", "xlsx", "json"] as const).map((f) => (
              <a
                key={f}
                href={href(f)}
                onClick={() => setOpen(false)}
                className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                {f.toUpperCase()}
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
