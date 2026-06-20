import type { Role } from "./types";

/** Capability checks shared by UI and server. RLS is the real enforcement; */
/* these mirror it so we can hide/disable controls in the UI.               */

export function canManageProjects(role: Role): boolean {
  return role === "admin" || role === "manager";
}

export function canImport(role: Role): boolean {
  return role === "admin" || role === "manager";
}

export function canManageUsers(role: Role): boolean {
  return role === "admin" || role === "manager";
}

/** Only admins can change another user's role or delete things. */
export function canManageRoles(role: Role): boolean {
  return role === "admin";
}

export function canDeleteLeads(role: Role): boolean {
  return role === "admin";
}

export function roleLabel(role: Role): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}
