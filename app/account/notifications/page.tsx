"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost } from "@/lib/api-client";
import { Button, EmptyState, ErrorState, Badge } from "@/components/ui";
import { BellIcon, ChevronLeftIcon, CheckIcon } from "@/components/icons";

interface Notif {
  _id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const { user, loading: sessionLoading, toast } = useApp();
  const router = useRouter();
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiGet<{ notifications: Notif[]; unreadCount: number }>("/api/notifications");
      setItems(res.notifications);
      setUnread(res.unreadCount);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load notifications");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/account/notifications"); return; }
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [user, sessionLoading, router]); // eslint-disable-line react-hooks/exhaustive-deps

  async function markAll() {
    try {
      await apiPost("/api/notifications/read-all", {});
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
      toast("All caught up");
    } catch {
      toast("Could not update notifications", "error");
    }
  }

  if (sessionLoading || loading) {
    return <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="flex flex-col gap-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-20 w-full !rounded-2xl" />)}</div></div>;
  }
  if (!user) return null;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-8">
      <Link href="/account" className="inline-flex items-center gap-1 text-sm font-semibold text-text-secondary hover:text-text-primary"><ChevronLeftIcon size={16} /> Account</Link>
      <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
        <h1 className="text-[26px] font-black tracking-tight flex items-center gap-2.5">Notifications {unread > 0 ? <Badge tone="accent">{unread} unread</Badge> : null}</h1>
        {unread > 0 ? <Button variant="secondary" size="sm" onClick={() => void markAll()}><CheckIcon size={15} /> Mark all read</Button> : null}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<BellIcon size={28} />} title="No notifications yet" body="Order confirmations, delivery updates and offers will appear here." action={<Link href="/"><Button>Browse restaurants</Button></Link>} />
      ) : (
        <ul className="mt-6 flex flex-col gap-2.5">
          {items.map((n) => {
            const inner = (
              <div className={`flex gap-3.5 border rounded-2xl px-4 py-3.5 transition-colors ${n.isRead ? "border-border-subtle" : "border-accent/40 bg-accent-soft/50"}`}>
                <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${n.isRead ? "bg-bg-panel text-text-muted" : "bg-accent text-white"}`}><BellIcon size={18} /></span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm">{n.title}</span>
                    {!n.isRead ? <span className="w-2 h-2 rounded-full bg-accent" aria-label="Unread" /> : null}
                  </span>
                  <span className="block text-[13px] text-text-secondary mt-0.5">{n.body}</span>
                  <span className="block text-[12px] text-text-muted mt-1">{new Date(n.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</span>
                </span>
              </div>
            );
            return (
              <li key={n._id}>
                {n.link ? <Link href={n.link} className="block hover:opacity-90">{inner}</Link> : inner}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
