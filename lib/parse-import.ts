import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { ParsedLead } from "./types";

/**
 * Maps the many possible header spellings from a WhatsApp export to our
 * canonical lead fields. Keys are lower-cased and stripped of spaces/underscores.
 */
const HEADER_ALIASES: Record<string, keyof ParsedLead> = {
  accountname: "account_name",
  name: "account_name",
  whatsappnumber: "whatsapp_number",
  number: "whatsapp_number",
  phone: "whatsapp_number",
  phonenumber: "whatsapp_number",
  chatid: "chat_id",
  chatstartdate: "chat_start_date",
  chatstarttime: "chat_start_time",
  firsttextmessage: "first_text_message",
  firstmessage: "first_text_message",
  lasttextmessage: "last_text_message",
  lastmessage: "last_text_message",
  exportedat: "exported_at",
};

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[\s_]+/g, "");
}

function emptyLead(): ParsedLead {
  return {
    account_name: null,
    whatsapp_number: null,
    chat_id: null,
    chat_start_date: null,
    chat_start_time: null,
    first_text_message: null,
    last_text_message: null,
    exported_at: null,
  };
}

function rowToLead(row: Record<string, unknown>): ParsedLead | null {
  const lead = emptyLead();
  let hasData = false;

  for (const [rawKey, rawValue] of Object.entries(row)) {
    const field = HEADER_ALIASES[normalizeKey(rawKey)];
    if (!field) continue;
    const value =
      rawValue === null || rawValue === undefined || rawValue === ""
        ? null
        : String(rawValue).trim();
    if (value) {
      lead[field] = value;
      hasData = true;
    }
  }

  // A lead must have at least a number or a name to be meaningful.
  if (!hasData || (!lead.whatsapp_number && !lead.account_name)) return null;
  return lead;
}

/** Parse a CSV string into leads. */
export function parseCsv(text: string): ParsedLead[] {
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  return result.data.map(rowToLead).filter((l): l is ParsedLead => l !== null);
}

/** Parse a JSON string (array of objects) into leads. */
export function parseJson(text: string): ParsedLead[] {
  const data = JSON.parse(text);
  const rows: Record<string, unknown>[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.leads)
      ? data.leads
      : [];
  return rows.map(rowToLead).filter((l): l is ParsedLead => l !== null);
}

/** Parse an XLSX ArrayBuffer (first sheet) into leads. */
export function parseXlsx(buffer: ArrayBuffer): ParsedLead[] {
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  // raw: false → date/time cells come back as formatted strings instead of
  // Excel serial numbers (e.g. "46301"); numbers stay readable.
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });
  return rows.map(rowToLead).filter((l): l is ParsedLead => l !== null);
}

/** Dispatch on file name/type. Runs in the browser (upload component). */
export async function parseFile(file: File): Promise<ParsedLead[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv")) {
    return parseCsv(await file.text());
  }
  if (name.endsWith(".json")) {
    return parseJson(await file.text());
  }
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    return parseXlsx(await file.arrayBuffer());
  }
  throw new Error("Unsupported file type. Use CSV, JSON, or XLSX.");
}
