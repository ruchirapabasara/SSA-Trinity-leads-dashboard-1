"use client";

import { useRouter } from "next/navigation";
import type { Lead } from "@/lib/types";
import { LEAD_COLUMNS } from "@/lib/types";
import ReminderBadge, { reminderState } from "./reminder-badge";
import { BuyingPotentialDots } from "./buying-potential-slider";

const STATUS_STYLES: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  contacted: "bg-purple-100 text-purple-700",
  visited: "bg-amber-100 text-amber-800",
  closed: "bg-green-100 text-green-700",
};

function renderCell(lead: Lead, key: keyof Lead) {
  const value = lead[key];
  switch (key) {
    case "status":
      return (
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
            STATUS_STYLES[lead.status] ?? "bg-gray-100 text-gray-600"
          }`}
        >
          {lead.status}
        </span>
      );
    case "buying_potential":
      return <BuyingPotentialDots value={lead.buying_potential} />;
    case "in_future_database":
      return lead.in_future_database ? (
        <span className="text-brand">★</span>
      ) : (
        <span className="text-gray-300">—</span>
      );
    case "reminder_date":
      return <ReminderBadge date={lead.reminder_date} />;
    case "first_text_message":
    case "last_text_message":
    case "special_note":
      return (
        <span className="block max-w-[220px] truncate" title={String(value ?? "")}>
          {value ? String(value) : <span className="text-gray-300">—</span>}
        </span>
      );
    default:
      return value ? (
        <span className="whitespace-nowrap">{String(value)}</span>
      ) : (
        <span className="text-gray-300">—</span>
      );
  }
}

export default function LeadsTable({ leads }: { leads: Lead[] }) {
  const router = useRouter();

  if (leads.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">
        No leads match your filters. Import a file or adjust the filters above.
      </div>
    );
  }

  return (
    <div className="thin-scroll overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="min-w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            {LEAD_COLUMNS.map((col) => (
              <th key={col.key} className="whitespace-nowrap px-3 py-2.5">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => {
            const r = reminderState(lead.reminder_date);
            const rowTint =
              r === "overdue"
                ? "bg-red-50/60"
                : r === "today"
                  ? "bg-amber-50/60"
                  : "";
            return (
              <tr
                key={lead.id}
                onClick={() => router.push(`/leads/${lead.id}`)}
                className={`cursor-pointer border-b border-gray-100 transition hover:bg-brand/5 ${rowTint}`}
              >
                {LEAD_COLUMNS.map((col) => (
                  <td key={col.key} className="px-3 py-2.5 align-top">
                    {renderCell(lead, col.key)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
