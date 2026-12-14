"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, formatMoney } from "@/lib/api-client";
import { Button, Badge, EmptyState, ErrorState } from "@/components/ui";
import { CartIcon, CalendarIcon, ChevronRightIcon } from "@/components/icons";

interface OrderSummary {
  _id: string;
  seq: number;
  restaurantName: string;
  status: string;
  fulfillment?: "delivery" | "pickup";
  totalCents: number;
  createdAt: string;
  scheduledFor: string | null;
  lines: { name: string; quantity: number }[];
  restaurantRating: number;
}

const STATUS_TONES: Record<string, "success" | "accent" | "warning" | "danger" | "neutral"> = {
  confirmed: "accent",
  preparing: "warning",
  ready: "warning",
  picked_up: "accent",
  on_the_way: "accent",
  delivered: "success",
  cancelled: "danger",
  scheduled: "neutral",
};

export default function OrdersPage() {
  const { user, loading: sessionLoading, toast, refreshCart } = useApp();
  const router = useRouter();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/orders"); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const list = await apiGet<OrderSummary[]>("/api/orders");
        if (!cancelled) setOrders(list);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load orders");
      } finally { if (!cancelled) setLoading(false); }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [user, sessionLoading, router]);

  async function reorder(order: OrderSummary) {
    setReorderingId(order._id);
    try {
      const res = await apiPost<{ added: number; skipped: number }>(`/api/orders/${order._id}/reorder`, {});
      await refreshCart();
      toast(res.skipped > 0 ? `Added ${res.added} items (${res.skipped} unavailable)` : "Added to cart");
      router.push("/checkout");
    } catch {
      toast("Could not reorder", "error");
    } finally { setReorderingId(null); }
  }

  if (sessionLoading || loading) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10" aria-busy="true">
        <div className="skeleton h-9 w-40" />
        <div className="flex flex-col gap-3 mt-6">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-24 w-full !rounded-2xl" />)}</div>
      </div>
    );
  }
  if (!user) return null;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-[26px] font-black tracking-tight">Your orders</h1>
      {orders.length === 0 ? (
        <EmptyState icon={<CartIcon size={28} />} title="No orders yet" body="When you place an order, it will show up here with live tracking." action={<Link href="/"><Button>Browse restaurants</Button></Link>} />
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o._id} className="border border-border-subtle rounded-2xl p-4 sm:p-5 hover:bg-bg-hover/60 transition-colors">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <Link href={`/orders/${o._id}`} className="font-bold text-[16px] hover:underline">{o.restaurantName}</Link>
                  <p className="text-[13px] text-text-secondary mt-0.5">
                    Order #{o.seq} · {new Date(o.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                  <p className="text-[13px] text-text-muted truncate max-w-md mt-0.5">
                    {o.lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge tone={STATUS_TONES[o.status] ?? "neutral"}>
                    {o.status === "scheduled" && o.scheduledFor ? <><CalendarIcon size={11} /> Scheduled {new Date(o.scheduledFor).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</> : o.status.replace(/_/g, " ")}
                  </Badge>
                  {o.fulfillment === "pickup" ? <Badge tone="success">Pickup</Badge> : null}
                  <span className="font-bold">{formatMoney(o.totalCents)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-3.5 flex-wrap">
                <Link href={`/orders/${o._id}`} className="inline-flex items-center gap-1 h-9 px-4 rounded-full bg-text-primary text-white text-[13px] font-semibold hover:opacity-85 transition-opacity">
                  {o.status === "delivered" ? "View & rate" : "Track order"} <ChevronRightIcon size={14} />
                </Link>
                <Button variant="secondary" size="sm" loading={reorderingId === o._id} onClick={() => void reorder(o)}>Reorder</Button>
                {o.restaurantRating > 0 ? <span className="text-[12px] text-text-muted">You rated it {o.restaurantRating}★</span> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
