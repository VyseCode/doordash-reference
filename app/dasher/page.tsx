"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, formatMoney } from "@/lib/api-client";
import { useLiveQuery } from "@/lib/hooks";
import { Badge, ErrorState, Avatar } from "@/components/ui";
import { BikeIcon, WalletIcon, StarIcon, CheckIcon } from "@/components/icons";

interface DasherOrder {
  _id: string;
  seq: number;
  restaurantName: string;
  status: string;
  totalCents: number;
  tipCents: number;
  createdAt: string;
  lines: { name: string; quantity: number }[];
}
interface DasherStats {
  name: string;
  vehicle: string;
  rating: number;
  ratingCount: number;
  deliveriesCompleted: number;
  earningsCents: number;
}

export default function DasherPage() {
  const { user, loading: sessionLoading } = useApp();
  const router = useRouter();
  const [stats, setStats] = useState<DasherStats | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/dasher"); return; }
    if (user.role !== "dasher") { router.replace("/"); return; }
  }, [user, sessionLoading, router]);

  const fetcher = useCallback(() => apiGet<DasherOrder[]>("/api/dasher/orders"), []);
  const { data: orders, error, loading, reload } = useLiveQuery<DasherOrder[]>(fetcher, {
    intervalMs: 5000,
    maxIntervalMs: 15000,
    enabled: user?.role === "dasher",
  });

  useEffect(() => {
    if (user?.role !== "dasher") return;
    let cancelled = false;
    const loadStats = async () => {
      try {
        const s = await apiGet<DasherStats>("/api/dasher/stats");
        if (!cancelled) setStats(s);
      } catch { /* optional */ }
    };
    void loadStats();
    const iv = setInterval(loadStats, 15000);
    return () => { cancelled = true; clearInterval(iv); };
  }, [user]);

  if (sessionLoading || (loading && !orders)) {
    return <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-80 w-full !rounded-2xl" /></div>;
  }
  if (!user || user.role !== "dasher") return null;
  if (error && !orders) return <ErrorState message={error} onRetry={() => void reload()} />;

  const list = orders ?? [];
  const active = list.filter((o) => ["picked_up", "on_the_way"].includes(o.status));

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3.5 flex-wrap">
        <Avatar name={user.name} size={52} />
        <div className="flex-1 min-w-0">
          <h1 className="text-[24px] font-black tracking-tight leading-tight">{user.name}</h1>
          <p className="text-sm text-text-secondary flex items-center gap-1.5"><BikeIcon size={15} /> {stats?.vehicle || user.vehicle || "Dasher"} · <StarIcon size={13} filled /> {stats?.rating ? stats.rating.toFixed(1) : "—"} ({stats?.ratingCount ?? 0} ratings)</p>
        </div>
        <Badge tone="success">On dash (simulated)</Badge>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-6">
        <div className="border border-border-subtle rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-text-muted"><CheckIcon size={13} /> Deliveries</p>
          <p className="text-[24px] font-black mt-1">{stats?.deliveriesCompleted ?? 0}</p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-text-muted"><WalletIcon size={13} /> Earnings (sim)</p>
          <p className="text-[24px] font-black mt-1">{formatMoney(stats?.earningsCents ?? 0)}</p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-text-muted"><BikeIcon size={13} /> Active now</p>
          <p className="text-[24px] font-black mt-1">{active.length}</p>
        </div>
      </div>

      <h2 className="font-bold text-[18px] mt-8 mb-3">Your deliveries</h2>
      {list.length === 0 ? (
        <p className="text-sm text-text-secondary border border-border-subtle rounded-2xl p-6 text-center">
          No deliveries assigned yet. When a customer order reaches pickup, you&apos;ll be assigned here automatically (simulated dispatch).
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((o) => (
            <li key={o._id} className="border border-border-subtle rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <p className="font-bold">{o.restaurantName} <span className="text-text-muted font-medium text-[13px]">· Order #{o.seq}</span></p>
                <p className="text-[13px] text-text-secondary mt-0.5 truncate max-w-md">{o.lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}</p>
                <p className="text-[12px] text-text-muted mt-0.5">{new Date(o.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · order total {formatMoney(o.totalCents)} · tip {formatMoney(o.tipCents)}</p>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <Badge tone={o.status === "delivered" ? "success" : "accent"}>{o.status.replace(/_/g, " ")}</Badge>
                <Link href={`/orders/${o._id}`} className="text-[13px] font-semibold text-accent hover:underline">View delivery</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[12px] text-text-muted mt-5">Simulated dispatch: dashers are auto-assigned at pickup and earn a simulated $4.50 per completed delivery.</p>
    </div>
  );
}
