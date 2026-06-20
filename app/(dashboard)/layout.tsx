import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canManageProjects, canManageUsers, roleLabel } from "@/lib/rbac";
import type { AppNotification } from "@/lib/types";
import SignOutButton from "@/components/sign-out-button";
import NotificationBell from "@/components/notification-bell";
import { ToastProvider } from "@/components/toast";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile();

  const supabase = await createClient();
  const { data: notifData } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);
  const notifications = (notifData ?? []) as AppNotification[];

  return (
    <ToastProvider>
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-brand-dark text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              {/* Replace public/logo.png with your SSA Trinity artwork. */}
              <img
                src="/logo.png"
                alt="SSA Trinity"
                className="h-8 w-8 rounded-lg"
              />
              <span className="hidden sm:inline">SSA Trinity</span>
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/" className="hover:text-brand-light">
                Leads
              </Link>
              {canManageProjects(profile.role) && (
                <Link href="/projects" className="hover:text-brand-light">
                  Projects
                </Link>
              )}
              {canManageUsers(profile.role) && (
                <Link href="/admin/users" className="hover:text-brand-light">
                  Users
                </Link>
              )}
              <Link href="/settings" className="hover:text-brand-light">
                Settings
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <NotificationBell userId={profile.id} initial={notifications} />
            <span className="hidden text-right sm:block">
              <span className="block font-medium">
                {profile.full_name ?? "User"}
              </span>
              <span className="block text-xs text-brand-light">
                {roleLabel(profile.role)}
              </span>
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
    </ToastProvider>
  );
}
