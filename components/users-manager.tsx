"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { canManageRoles, roleLabel } from "@/lib/rbac";
import type { Profile, Project, Role } from "@/lib/types";

const ALL_ROLES: Role[] = ["admin", "manager", "agent"];

export default function UsersManager({
  users,
  projects,
  role,
}: {
  users: Profile[];
  projects: Project[];
  role: Role;
}) {
  const router = useRouter();
  const isAdmin = canManageRoles(role);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("agent");
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function toggleProject(id: string) {
    setProjectIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        full_name: fullName,
        role: isAdmin ? newRole : "agent",
        projectIds,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not create user.");
      return;
    }
    setMessage(`User ${email} created.`);
    setEmail("");
    setFullName("");
    setPassword("");
    setProjectIds([]);
    router.refresh();
  }

  async function changeRole(userId: string, role: Role) {
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Could not update role.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Users</h1>

      <form
        onSubmit={createUser}
        className="space-y-3 rounded-xl border border-gray-200 bg-white p-5"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          {isAdmin ? "Add a user" : "Add an agent"}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Temporary password"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          {isAdmin && (
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Role)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </select>
          )}
        </div>

        {projects.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
              Assign to projects
            </p>
            <div className="flex flex-wrap gap-2">
              {projects.map((p) => (
                <label
                  key={p.id}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${
                    projectIds.includes(p.id)
                      ? "border-brand bg-brand/10 text-brand-dark"
                      : "border-gray-300 text-gray-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={projectIds.includes(p.id)}
                    onChange={() => toggleProject(p.id)}
                  />
                  {p.name}
                </label>
              ))}
            </div>
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {message && <p className="text-sm text-green-700">{message}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? "Creating…" : "Create user"}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <ul className="divide-y divide-gray-100">
          {users.map((u) => (
            <li
              key={u.id}
              className="flex items-center justify-between px-5 py-3"
            >
              <Link
                href={`/admin/users/${u.id}`}
                className="text-sm font-medium text-gray-800 hover:text-brand hover:underline"
              >
                {u.full_name ?? "(no name)"}
              </Link>
              <div className="flex items-center gap-3">
                <Link
                  href={`/admin/users/${u.id}`}
                  className="text-xs text-brand hover:underline"
                >
                  View log
                </Link>
                {isAdmin ? (
                  <select
                    value={u.role}
                    onChange={(e) => changeRole(u.id, e.target.value as Role)}
                    className="rounded-lg border border-gray-300 px-2 py-1 text-sm"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {roleLabel(r)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                    {roleLabel(u.role)}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
