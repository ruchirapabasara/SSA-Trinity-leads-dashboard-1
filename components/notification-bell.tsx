"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { enablePush, type PushStatus } from "@/lib/push-client";
import { useToast } from "./toast";
import type { AppNotification } from "@/lib/types";

const PUSH_LABEL: Record<PushStatus, string> = {
  subscribed: "Push notifications on ✓",
  denied: "Blocked in browser settings",
  unsupported: "Not supported on this device",
  "no-key": "Push not configured",
  error: "Could not enable — try again",
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function NotificationBell({
  userId,
  initial,
}: {
  userId: string;
  initial: AppNotification[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>(initial);
  const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);
  const [enabling, setEnabling] = useState(false);

  const unread = items.filter((n) => !n.read).length;

  useEffect(() => {
    const channel = supabase
      .channel("notifications-stream")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const n = payload.new as AppNotification;
          setItems((prev) => [n, ...prev].slice(0, 50));
          show(n.title, n.body ?? undefined);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, userId, show]);

  async function markAllRead() {
    const ids = items.filter((n) => !n.read).map((n) => n.id);
    if (ids.length === 0) return;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    await supabase.from("notifications").update({ read: true }).in("id", ids);
  }

  async function openItem(n: AppNotification) {
    if (!n.read) {
      setItems((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)),
      );
      await supabase.from("notifications").update({ read: true }).eq("id", n.id);
    }
    setOpen(false);
    if (n.url) router.push(n.url);
  }

  async function turnOnPush() {
    setEnabling(true);
    const status = await enablePush(supabase, userId);
    setPushStatus(status);
    setEnabling(false);
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-1.5 text-xl hover:bg-white/10"
        aria-label="Notifications"
      >
        🔔
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-gray-200 bg-white text-gray-800 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2">
              <span className="text-sm font-semibold">Notifications</span>
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-brand hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-gray-400">
                  No notifications yet.
                </p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => openItem(n)}
                    className={`block w-full border-b border-gray-50 px-4 py-2.5 text-left hover:bg-gray-50 ${
                      n.read ? "" : "bg-brand/5"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {!n.read && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                      )}
                      <div className={n.read ? "pl-4" : ""}>
                        <p className="text-sm font-medium">{n.title}</p>
                        {n.body && (
                          <p className="text-xs text-gray-500">{n.body}</p>
                        )}
                        <p className="mt-0.5 text-[10px] text-gray-400">
                          {timeAgo(n.created_at)}
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="border-t border-gray-100 px-4 py-2">
              <button
                onClick={turnOnPush}
                disabled={enabling || pushStatus === "subscribed"}
                className="w-full rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {enabling
                  ? "Enabling…"
                  : pushStatus
                    ? PUSH_LABEL[pushStatus]
                    : "🔔 Enable device push notifications"}
              </button>
              <p className="mt-1 text-center text-[10px] text-gray-400">
                On iPhone/iPad: Share → Add to Home Screen first.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
