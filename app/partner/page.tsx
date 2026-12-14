"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, formatMoney, ApiClientError } from "@/lib/api-client";
import { useLiveQuery } from "@/lib/hooks";
import { Button, Badge, ErrorState } from "@/components/ui";
import { StoreIcon, ChartIcon, WalletIcon, ClockIcon, CheckIcon } from "@/components/icons";

interface PartnerOrder {
  _id: string;
  seq: number;
  status: string;
  fulfillment?: "delivery" | "pickup";
  pickupCode?: string;
  totalCents: number;
  createdAt: string;
  lines: { name: string; quantity: number }[];
  addressSnapshot: { street: string; city: string } | null;
}
interface PartnerData {
  restaurant: { _id: string; name: string; slug: string; rating: number; ratingCount: number };
  orders: PartnerOrder[];
}
interface StatsData {
  ordersToday: number;
  activeOrders: number;
  revenueCents: number;
  pickupOrdersToday?: number;
  deliveryOrdersToday?: number;
}

const STATUS_TONES: Record<string, "success" | "accent" | "warning" | "danger" | "neutral"> = {
  confirmed: "accent",
  preparing: "warning",
  ready: "success",
  picked_up: "accent",
  on_the_way: "accent",
  delivered: "neutral",
  cancelled: "danger",
  scheduled: "neutral",
};

export default function PartnerPage() {
  const { user, loading: sessionLoading, toast } = useApp();
  const router = useRouter();
  const [stats, setStats] = useState<StatsData | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/partner"); return; }
    if (user.role !== "partner") { router.replace("/"); return; }
  }, [user, sessionLoading, router]);

  const fetcher = useCallback(() => apiGet<PartnerData>("/api/partner/orders"), []);
  const { data, error, loading, reload } = useLiveQuery<PartnerData>(fetcher, {
    intervalMs: 5000,
    maxIntervalMs: 15000,
    enabled: user?.role === "partner",
  });

  useEffect(() => {
    if (user?.role !== "partner") return;
    let cancelled = false;
    const loadStats = async () => {
      try {
        const s = await apiGet<StatsData>("/api/partner/stats");
        if (!cancelled) setStats(s);
      } catch { /* stats optional */ }
    };
    void loadStats();
    const iv = setInterval(loadStats, 15000);
    return () => { cancelled = true; clearInterval(iv); };
  }, [user]);

  async function setStatus(orderId: string, status: "preparing" | "ready" | "cancelled") {
    setBusyId(orderId);
    try {
      await apiPost(`/api/partner/orders/${orderId}/status`, { status });
      toast(status === "cancelled" ? "Order cancelled" : status === "ready" ? "Marked ready for pickup" : "Order accepted — preparing");
      await reload();
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not update order", "error");
    } finally { setBusyId(null); }
  }

  if (sessionLoading || (loading && !data)) {
    return <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-80 w-full !rounded-2xl" /></div>;
  }
  if (!user || user.role !== "partner") return null;
  if (error && !data) return <ErrorState message={error} onRetry={() => void reload()} />;
  if (!data) return null;

  const active = data.orders.filter((o) => ["confirmed", "preparing", "ready", "picked_up", "on_the_way", "scheduled"].includes(o.status));

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="w-12 h-12 rounded-2xl bg-text-primary text-white flex items-center justify-center"><StoreIcon size={24} /></span>
        <div className="flex-1 min-w-0">
          <h1 className="text-[24px] font-black tracking-tight leading-tight truncate">{data.restaurant.name}</h1>
          <p className="text-sm text-text-secondary">Partner dashboard · ★ {data.restaurant.rating.toFixed(1)} ({data.restaurant.ratingCount} ratings)</p>
        </div>
        <Link href={`/restaurants/${data.restaurant.slug}`} className="text-sm font-semibold text-accent hover:underline">View storefront</Link>
        <Link href="/partner/menu" className="inline-flex h-10 px-4 items-center rounded-full bg-text-primary text-white text-sm font-semibold hover:opacity-85">Manage menu</Link>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-6">
        <div className="border border-border-subtle rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-text-muted"><ClockIcon size={13} /> Orders today</p>
          <p className="text-[24px] font-black mt-1">{stats?.ordersToday ?? "—"}</p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-text-muted"><ChartIcon size={13} /> Active now</p>
          <p className="text-[24px] font-black mt-1">{stats?.activeOrders ?? active.length}</p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-text-muted"><WalletIcon size={13} /> Revenue (sim)</p>
          <p className="text-[24px] font-black mt-1">{stats ? formatMoney(stats.revenueCents) : "—"}</p>
        </div>
      </div>
      {stats && (stats.pickupOrdersToday ?? 0) + (stats.deliveryOrdersToday ?? 0) > 0 ? (
        <p className="text-[13px] text-text-secondary mt-3">
          Today: <span className="font-bold text-text-primary">{stats.pickupOrdersToday ?? 0} pickup</span> · <span className="font-bold text-text-primary">{stats.deliveryOrdersToday ?? 0} delivery</span>
        </p>
      ) : null}

      <h2 className="font-bold text-[18px] mt-8 mb-3">Incoming orders</h2>
      {data.orders.length === 0 ? (
        <p className="text-sm text-text-secondary border border-border-subtle rounded-2xl p-6 text-center">No orders yet. Place a test order as a customer to see it land here in real time.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.orders.map((o) => (
            <li key={o._id} className="border border-border-subtle rounded-2xl p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="font-bold">Order #{o.seq} <span className="text-text-muted font-medium text-[13px]">· {new Date(o.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></p>
                  <p className="text-[13px] text-text-secondary mt-0.5 truncate max-w-md">{o.lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}</p>
                  {o.fulfillment === "pickup" ? (
                    <p className="text-[12px] text-text-muted mt-0.5">Pickup at counter{o.pickupCode ? ` · code ${o.pickupCode}` : ""} — customer collects, no dasher</p>
                  ) : o.addressSnapshot ? (
                    <p className="text-[12px] text-text-muted mt-0.5">Deliver to {o.addressSnapshot.street}, {o.addressSnapshot.city}</p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge tone={STATUS_TONES[o.status] ?? "neutral"}>{o.status.replace(/_/g, " ")}</Badge>
                  <Badge tone={o.fulfillment === "pickup" ? "success" : "neutral"}>{o.fulfillment === "pickup" ? "Pickup" : "Delivery"}</Badge>
                  <span className="font-bold">{formatMoney(o.totalCents)}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-3.5">
                {o.status === "confirmed" ? (
                  <>
                    <Button size="sm" loading={busyId === o._id} onClick={() => void setStatus(o._id, "preparing")}><CheckIcon size={15} /> Accept &amp; start preparing</Button>
                    <Button size="sm" variant="danger" loading={busyId === o._id} onClick={() => void setStatus(o._id, "cancelled")}>Reject order</Button>
                  </>
                ) : null}
                {o.status === "preparing" ? (
                  <Button size="sm" loading={busyId === o._id} onClick={() => void setStatus(o._id, "ready")}><CheckIcon size={15} /> Mark ready for pickup</Button>
                ) : null}
                {["picked_up", "on_the_way", "delivered"].includes(o.status) ? <span className="text-[13px] text-text-muted inline-flex items-center gap-1.5"><CheckIcon size={14} className="text-success" /> {o.fulfillment === "pickup" ? "Collected at the counter — nothing to do" : "With the dasher — nothing to do"}</span> : null}
                {o.status === "scheduled" ? <span className="text-[13px] text-text-muted">Scheduled order — fires at the customer&apos;s slot.</span> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
