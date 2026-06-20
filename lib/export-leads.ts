import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { Lead } from "./types";
import { LEAD_COLUMNS } from "./types";

/** Flatten a lead into a labelled row for export, using the table column order. */
function leadToRow(lead: Lead): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const col of LEAD_COLUMNS) {
    const value = lead[col.key];
    row[col.label] =
      typeof value === "boolean" ? (value ? "Yes" : "No") : (value ?? "");
  }
  return row;
}

export type ExportFormat = "csv" | "xlsx" | "json";

export interface ExportResult {
  body: string | Buffer;
  contentType: string;
  extension: string;
}

export function buildExport(leads: Lead[], format: ExportFormat): ExportResult {
  const rows = leads.map(leadToRow);

  if (format === "json") {
    return {
      body: JSON.stringify(rows, null, 2),
      contentType: "application/json",
      extension: "json",
    };
  }

  if (format === "csv") {
    return {
      body: Papa.unparse(rows),
      contentType: "text/csv;charset=utf-8",
      extension: "csv",
    };
  }

  // xlsx
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leads");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return {
    body: buffer as Buffer,
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    extension: "xlsx",
  };
}
