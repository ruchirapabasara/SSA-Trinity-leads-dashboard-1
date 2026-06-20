export type Role = "admin" | "manager" | "agent";

export type LeadStatus = "new" | "contacted" | "visited" | "closed";

export interface Profile {
  id: string;
  full_name: string | null;
  role: Role;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  // imported
  account_name: string | null;
  whatsapp_number: string | null;
  chat_id: string | null;
  chat_start_date: string | null;
  chat_start_time: string | null;
  first_text_message: string | null;
  last_text_message: string | null;
  exported_at: string | null;
  // sales tracking
  visit_day: string | null;
  reminder_date: string | null;
  special_note: string | null;
  note_date: string | null;
  buying_potential: number;
  in_future_database: boolean;
  status: LeadStatus;
  created_at: string;
  updated_at: string;
}

/** Shape produced by the import parser before insertion. */
export interface ParsedLead {
  account_name: string | null;
  whatsapp_number: string | null;
  chat_id: string | null;
  chat_start_date: string | null;
  chat_start_time: string | null;
  first_text_message: string | null;
  last_text_message: string | null;
  exported_at: string | null;
}

export type ImportMode = "append" | "merge";

export type ConflictMode = "overwrite" | "skip" | "keepboth";

export interface ActivityEntry {
  id: string;
  user_id: string;
  action: string;
  detail: string | null;
  lead_id: string | null;
  created_at: string;
}

export interface NotificationSettings {
  user_id: string;
  timezone: string;
  reminder_enabled: boolean;
  reminder_lead_days: number;
  reminder_hour: number;
  visit_enabled: boolean;
  visit_lead_days: number;
  visit_hour: number;
  import_enabled: boolean;
  lead_update_enabled: boolean;
  updated_at: string;
}

export const DEFAULT_SETTINGS: Omit<NotificationSettings, "user_id" | "updated_at"> = {
  timezone: "Asia/Colombo",
  reminder_enabled: true,
  reminder_lead_days: 0,
  reminder_hour: 8,
  visit_enabled: true,
  visit_lead_days: 0,
  visit_hour: 8,
  import_enabled: true,
  lead_update_enabled: true,
};

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  url: string | null;
  kind: "info" | "import" | "lead_update" | "reminder" | "visit";
  lead_id: string | null;
  read: boolean;
  created_at: string;
}

export const LEAD_STATUSES: LeadStatus[] = [
  "new",
  "contacted",
  "visited",
  "closed",
];

/** Columns exposed in the horizontally-scrolling leads table, in order. */
export const LEAD_COLUMNS: { key: keyof Lead; label: string }[] = [
  { key: "account_name", label: "Name" },
  { key: "whatsapp_number", label: "WhatsApp #" },
  { key: "status", label: "Status" },
  { key: "buying_potential", label: "Buying Potential" },
  { key: "in_future_database", label: "Future DB" },
  { key: "visit_day", label: "Visit Day" },
  { key: "reminder_date", label: "Reminder" },
  { key: "note_date", label: "Date" },
  { key: "special_note", label: "Special Note" },
  { key: "first_text_message", label: "First Message" },
  { key: "last_text_message", label: "Last Message" },
  { key: "chat_start_date", label: "Chat Start Date" },
  { key: "chat_start_time", label: "Chat Start Time" },
  { key: "chat_id", label: "Chat ID" },
  { key: "exported_at", label: "Exported At" },
];
