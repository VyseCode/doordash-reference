"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, formatMoney, ApiClientError } from "@/lib/api-client";
import { useLiveQuery } from "@/lib/hooks";
import { Button, Badge, ErrorState, StarRatingInput } from "@/components/ui";
import { CheckIcon, BikeIcon, StoreIcon, MapPinIcon, PhoneIcon, ClockIcon, CalendarIcon, ShieldIcon } from "@/components/icons";

interface OrderLine {
  name: string;
  unitPriceCents: number;
  quantity: number;
  options: { groupName: string; optionName: string; priceDeltaCents: number }[];
  specialInstructions?: string;
  addedBy?: string;
}
interface Order {
  _id: string;
  seq: number;
  restaurantName: string;
  restaurantId: string;
  fulfillment?: "delivery" | "pickup";
  pickupCode?: string;
  pickupAddressLine?: string;
  pickupInstructions?: string;
  dasherName: string;
  dasherVehicle: string;
  dasherRating: number;
  lines: OrderLine[];
  subtotalCents: number;
  deliveryFeeCents: number;
  serviceFeeCents: number;
  promoDiscountCents: number;
  tipCents: number;
  taxCents: number;
  totalCents: number;
  deliveryFeeSavedCents: number;
  status: string;
  statusHistory: { status: string; at: string }[];
  addressSnapshot: { label: string; street: string; apt?: string; city: string; state: string; zip: string } | null;
  paymentLast4: string;
  scheduledFor: string | null;
  groupMembers: string[];
  restaurantRating: number;
  dasherRatingGiven: number;
  createdAt: string;
  etaMinutes: number;
}

const PIPELINE = [
  { id: "confirmed", label: "Confirmed", desc: "Restaurant accepted your order" },
  { id: "preparing", label: "Preparing", desc: "Your food is being made" },
  { id: "ready", label: "Ready for pickup", desc: "Waiting for your dasher" },
  { id: "picked_up", label: "Picked up", desc: "Dasher has your order" },
  { id: "on_the_way", label: "On the way", desc: "Heading to you" },
  { id: "delivered", label: "Delivered", desc: "Enjoy your meal" },
];

const PICKUP_PIPELINE = [
  { id: "confirmed", label: "Confirmed", desc: "Restaurant accepted your order" },
  { id: "preparing", label: "Preparing", desc: "Your food is being made" },
  { id: "ready", label: "Ready at the counter", desc: "Head over and show your pickup code" },
  { id: "picked_up", label: "Picked up", desc: "You collected your order at the counter" },
  { id: "delivered", label: "Collected", desc: "Enjoy your meal" },
];

function statusIndex(status: string, pickup = false): number {
  return (pickup ? PICKUP_PIPELINE : PIPELINE).findIndex((s) => s.id === status);
}

function RouteSchematic({ status, restaurantName }: { status: string; restaurantName: string }) {
  const idx = statusIndex(status);
  const pickedUp = idx >= 3;
  const delivered = status === "delivered";
  // Progress along path: 0 = at restaurant, 0.5 = picked up mid-route, 1 = delivered
  const progress = delivered ? 1 : status === "on_the_way" ? 0.72 : pickedUp ? 0.45 : 0.08;
  const x = 40 + progress * 320;
  const y = 110 - progress * 62 + Math.sin(progress * Math.PI) * -14;
  return (
    <div className="border border-border-subtle rounded-2xl overflow-hidden" aria-label={`Delivery route schematic: ${restaurantName} to your door`}>
      <svg viewBox="0 0 400 150" className="w-full h-auto block" role="img" aria-label="Simulated delivery route map">
        <rect width="400" height="150" fill="#f7f7f7" />
        {/* streets */}
        <g stroke="#e3e3e3" strokeWidth="10">
          <path d="M0 118 H400" />
          <path d="M70 0 V150" />
          <path d="M200 0 V150" />
          <path d="M330 0 V150" />
          <path d="M0 52 H400" />
        </g>
        <g stroke="#ffffff" strokeWidth="1.5" strokeDasharray="8 6">
          <path d="M0 118 H400" />
          <path d="M0 52 H400" />
        </g>
        {/* route */}
        <path d="M40 110 C 130 96, 210 70, 360 48" fill="none" stroke="#d9d9d9" strokeWidth="4" strokeLinecap="round" />
        <path d="M40 110 C 130 96, 210 70, 360 48" fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${progress * 340} 340`} />
        {/* restaurant pin */}
        <g>
          <circle cx="40" cy="110" r="13" fill="var(--text-primary)" />
          <text x="40" y="115" textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">R</text>
          <text x="40" y="138" textAnchor="middle" fontSize="10" fill="var(--text-secondary)" fontWeight="600">{restaurantName.slice(0, 18)}</text>
        </g>
        {/* home pin */}
        <g>
          <circle cx="360" cy="48" r="13" fill={delivered ? "var(--success)" : "var(--bg-raised)"} stroke="var(--text-primary)" strokeWidth="2" />
          <path d="M354 48 l6 -6 6 6 M356.5 46 v6 h7 v-6" stroke={delivered ? "#fff" : "var(--text-primary)"} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <text x="360" y="30" textAnchor="middle" fontSize="10" fill="var(--text-secondary)" fontWeight="600">Your door</text>
        </g>
        {/* dasher marker */}
        {!delivered ? (
          <g>
            <circle cx={x} cy={y} r="12" fill="var(--accent)" stroke="#fff" strokeWidth="2.5" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="10" fill="#fff" fontWeight="800">D</text>
          </g>
        ) : (
          <g>
            <circle cx="360" cy="48" r="20" fill="none" stroke="var(--success)" strokeWidth="2" opacity="0.5" />
          </g>
        )}
      </svg>
      <p className="px-4 py-2.5 text-[12px] text-text-muted border-t border-border-subtle flex items-center gap-1.5">
        <MapPinIcon size={13} /> Simulated route schematic — dasher position advances with order status.
      </p>
    </div>
  );
}

export default function OrderTrackingPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { toast, refreshCart } = useApp();
  const [cancelling, setCancelling] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [restRating, setRestRating] = useState(0);
  const [dasherRating, setDasherRating] = useState(0);
  const [ratingBusy, setRatingBusy] = useState(false);

  const fetcher = useCallback(() => apiGet<Order>(`/api/orders/${id}`), [id]);
  const { data: order, error, loading } = useLiveQuery<Order>(fetcher, {
    intervalMs: 3000,
    maxIntervalMs: 12000,
    stopWhen: (o) => o.status === "delivered" || o.status === "cancelled",
  });

  useEffect(() => {
    if (!order) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      setRestRating(order.restaurantRating || 0);
      setDasherRating(order.dasherRatingGiven || 0);
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?._id]);

  async function cancel() {
    if (!order) return;
    setCancelling(true);
    try {
      await apiPost(`/api/orders/${order._id}/cancel`, { reason: "Changed my mind" });
      toast("Order cancelled", "info");
      router.refresh();
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not cancel order", "error");
    } finally { setCancelling(false); }
  }

  async function reorder() {
    if (!order) return;
    setReordering(true);
    try {
      const res = await apiPost<{ added: number; skipped: number }>(`/api/orders/${order._id}/reorder`, {});
      await refreshCart();
      toast(res.skipped > 0 ? `Added ${res.added} items (${res.skipped} unavailable)` : "Order added to cart", "success");
      router.push("/checkout");
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not reorder", "error");
    } finally { setReordering(false); }
  }

  async function submitRating() {
    if (!order) return;
    setRatingBusy(true);
    try {
      await apiPost(`/api/orders/${order._id}/rating`, {
        ...(restRating ? { restaurantRating: restRating } : {}),
        ...(dasherRating ? { dasherRating } : {}),
      });
      toast("Thanks for rating!");
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not save rating", "error");
    } finally { setRatingBusy(false); }
  }

  if (loading && !order) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10" aria-busy="true">
        <div className="skeleton h-9 w-1/2" />
        <div className="skeleton h-48 w-full mt-6 !rounded-2xl" />
        <div className="skeleton h-64 w-full mt-6 !rounded-2xl" />
      </div>
    );
  }
  if (error && !order) return <ErrorState message={error} />;
  if (!order) return null;

  const isPickup = order.fulfillment === "pickup";
  const pipeline = isPickup ? PICKUP_PIPELINE : PIPELINE;
  const idx = statusIndex(order.status, isPickup);
  const isCancelled = order.status === "cancelled";
  const isScheduled = order.status === "scheduled";
  const canCancel = ["confirmed", "preparing", "scheduled"].includes(order.status);
  const headline = isCancelled
    ? "Order cancelled"
    : isScheduled
      ? "Order scheduled"
      : order.status === "delivered"
        ? isPickup ? "Collected — enjoy!" : "Delivered — enjoy!"
        : pipeline[Math.max(idx, 0)]?.label ?? "Processing";

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
      <p className="text-[13px] text-text-muted">Order <span className="font-bold text-text-primary">#{order.seq}</span> · {new Date(order.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</p>
      <h1 className="text-[26px] font-black tracking-tight mt-1 flex items-center gap-2.5 flex-wrap">
        {headline}
        {isScheduled && order.scheduledFor ? <Badge tone="accent"><CalendarIcon size={11} /> {new Date(order.scheduledFor).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</Badge> : null}
        {isPickup ? <Badge tone="success">Pickup · $0 fee</Badge> : null}
        {order.deliveryFeeSavedCents > 0 ? <Badge tone="success">Saved {formatMoney(order.deliveryFeeSavedCents)} delivery fee</Badge> : null}
      </h1>
      <p className="text-sm text-text-secondary mt-1 flex items-center gap-1.5">
        <StoreIcon size={15} /> {order.restaurantName}
        {!isCancelled && !isScheduled ? <><span aria-hidden="true">·</span><ClockIcon size={14} /> {isPickup ? `Ready in ~${order.etaMinutes} min` : `Arriving in ~${order.etaMinutes} min`}</> : null}
      </p>

      <div className="grid md:grid-cols-[1fr_320px] gap-6 mt-6 items-start">
        <div className="flex flex-col gap-5 min-w-0">
          {isPickup ? (
            <section className="border border-border-subtle rounded-2xl p-5" aria-label="Pickup details">
              <h2 className="font-bold text-[16px] flex items-center gap-2"><StoreIcon size={19} className="text-accent" /> Pickup at {order.restaurantName}</h2>
              {order.pickupAddressLine ? <p className="text-sm text-text-secondary mt-1.5 flex items-center gap-1.5"><MapPinIcon size={14} /> {order.pickupAddressLine}</p> : null}
              {order.pickupInstructions ? <p className="text-[13px] text-text-secondary mt-1">{order.pickupInstructions}</p> : null}
              <div className="mt-4 bg-bg-panel rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Show this code at the counter</p>
                  <p className="text-[22px] font-black tracking-widest mt-0.5">{order.pickupCode || `PK-${String(order.seq).padStart(4, "0")}`}</p>
                </div>
                <Badge tone="success">No dasher — you collect it</Badge>
              </div>
              <p className="text-[12px] text-text-muted mt-3 flex items-center gap-1.5"><ShieldIcon size={13} /> Pickup is simulated — statuses advance on timers, just like delivery.</p>
            </section>
          ) : (
            <RouteSchematic status={order.status} restaurantName={order.restaurantName} />
          )}

          {!isPickup && order.dasherName && !isCancelled ? (
            <section className="border border-border-subtle rounded-2xl p-4 flex items-center gap-3.5" aria-label="Your dasher">
              <span className="w-12 h-12 rounded-full bg-text-primary text-white flex items-center justify-center font-black text-lg shrink-0" aria-hidden="true">
                {order.dasherName.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-bold">{order.dasherName} <span className="text-text-muted font-medium text-[13px]">· {order.dasherVehicle || "Dasher"}</span></p>
                <p className="text-[13px] text-text-secondary flex items-center gap-1"><BikeIcon size={14} /> ★ {order.dasherRating ? order.dasherRating.toFixed(1) : "New"} dasher rating</p>
              </div>
              <button onClick={() => toast("Calling is simulated — your dasher is on the way!", "info")} aria-label={`Call ${order.dasherName} (simulated)`} className="w-11 h-11 rounded-full bg-success text-white flex items-center justify-center hover:opacity-85 active:scale-95 transition-all shrink-0">
                <PhoneIcon size={19} />
              </button>
            </section>
          ) : null}

          <section className="border border-border-subtle rounded-2xl p-5" aria-label="Order progress">
            <h2 className="font-bold text-[16px] mb-4">Order progress</h2>
            {isCancelled ? (
              <p className="text-sm text-danger font-medium">This order was cancelled. Any simulated payment was voided.</p>
            ) : isScheduled ? (
              <p className="text-sm text-text-secondary flex items-center gap-2"><CalendarIcon size={16} className="text-accent" /> Scheduled for {order.scheduledFor ? new Date(order.scheduledFor).toLocaleString() : ""}. The restaurant will confirm when your slot arrives — this page updates automatically.</p>
            ) : (
              <ol className="relative">
                {pipeline.map((step, i) => {
                  const done = i < idx;
                  const current = i === idx;
                  const at = order.statusHistory.find((h) => h.status === step.id)?.at;
                  return (
                    <li key={step.id} className="flex gap-3.5 pb-5 last:pb-0 relative">
                      {i < pipeline.length - 1 ? <span aria-hidden="true" className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${done || current ? "bg-success" : "bg-border-subtle"}`} /> : null}
                      <span className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-2 ${done ? "bg-success border-success text-white" : current ? "bg-accent border-accent text-white" : "bg-bg-raised border-border-subtle text-text-muted"}`}>
                        {done ? <CheckIcon size={14} /> : current ? <span className="w-2.5 h-2.5 rounded-full bg-white anim-pulse-dot" /> : <span className="text-[11px] font-bold">{i + 1}</span>}
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className={`font-bold text-sm ${current || done ? "text-text-primary" : "text-text-muted"}`}>{step.label}</p>
                        <p className="text-[13px] text-text-secondary">{step.desc}{at ? ` · ${new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            <p className="flex items-center gap-1.5 text-[12px] text-text-muted mt-4"><ShieldIcon size={13} /> {isPickup ? "Pickup is simulated — statuses advance on timers." : "Delivery is simulated — statuses advance on timers."}</p>
          </section>

          {order.status === "delivered" ? (
            <section className="border border-border-subtle rounded-2xl p-5" aria-label="Rate your order">
              <h2 className="font-bold text-[16px]">Rate your order</h2>
              <div className="grid sm:grid-cols-2 gap-4 mt-3">
                <div>
                  <p className="text-sm font-semibold mb-1.5">{order.restaurantName}</p>
                  <StarRatingInput label="Restaurant rating" value={restRating} onChange={setRestRating} />
                </div>
                {!isPickup && order.dasherName ? (
                  <div>
                    <p className="text-sm font-semibold mb-1.5">Your dasher · {order.dasherName}</p>
                    <StarRatingInput label="Dasher rating" value={dasherRating} onChange={setDasherRating} />
                  </div>
                ) : null}
              </div>
              <Button className="mt-4" loading={ratingBusy} disabled={!restRating && !dasherRating} onClick={() => void submitRating()}>Submit rating</Button>
            </section>
          ) : null}
        </div>

        <aside className="border border-border-subtle rounded-2xl p-5 bg-bg-raised" aria-label="Order details">
          <h2 className="font-bold text-[16px]">Order details</h2>
          <ul className="mt-3 divide-y divide-border-subtle">
            {order.lines.map((l, i) => (
              <li key={i} className="py-2.5 text-sm flex justify-between gap-3">
                <span className="min-w-0">
                  <span className="font-semibold">{l.quantity} × {l.name}</span>
                  {l.options?.length > 0 ? <span className="block text-[12px] text-text-muted">{l.options.map((o) => o.optionName).join(", ")}</span> : null}
                  {l.addedBy ? <span className="block text-[11px] text-accent font-semibold">by {l.addedBy}</span> : null}
                </span>
                <span className="font-semibold shrink-0">{formatMoney(l.unitPriceCents * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 text-sm border-t border-border-subtle pt-3">
            <div className="flex justify-between"><dt className="text-text-secondary">Subtotal</dt><dd>{formatMoney(order.subtotalCents)}</dd></div>
            {order.promoDiscountCents > 0 ? <div className="flex justify-between text-accent font-semibold"><dt>Promo discount</dt><dd>−{formatMoney(order.promoDiscountCents)}</dd></div> : null}
            <div className="flex justify-between"><dt className="text-text-secondary">{isPickup ? "Pickup fee" : "Delivery fee"}</dt><dd>{order.deliveryFeeCents === 0 ? "$0.00" : formatMoney(order.deliveryFeeCents)}</dd></div>
            <div className="flex justify-between"><dt className="text-text-secondary">Service fee</dt><dd>{formatMoney(order.serviceFeeCents)}</dd></div>
            <div className="flex justify-between"><dt className="text-text-secondary">Tax</dt><dd>{formatMoney(order.taxCents)}</dd></div>
            {!isPickup ? <div className="flex justify-between"><dt className="text-text-secondary">Tip</dt><dd>{formatMoney(order.tipCents)}</dd></div> : null}
            <div className="flex justify-between font-bold text-[15px] border-t border-border-subtle pt-2"><dt>Total</dt><dd>{formatMoney(order.totalCents)}</dd></div>
          </dl>
          <p className="text-[12px] text-text-muted mt-3">Paid with simulated card ····{order.paymentLast4}</p>
          {isPickup ? (
            <p className="text-[13px] text-text-secondary mt-2 flex items-start gap-1.5"><MapPinIcon size={14} className="mt-0.5 shrink-0" /> Pickup · {order.pickupAddressLine || order.restaurantName}{order.pickupCode ? ` · Code ${order.pickupCode}` : ""}</p>
          ) : order.addressSnapshot ? (
            <p className="text-[13px] text-text-secondary mt-2 flex items-start gap-1.5"><MapPinIcon size={14} className="mt-0.5 shrink-0" /> {order.addressSnapshot.street}{order.addressSnapshot.apt ? `, ${order.addressSnapshot.apt}` : ""}, {order.addressSnapshot.city}, {order.addressSnapshot.state} {order.addressSnapshot.zip}</p>
          ) : null}
          {order.groupMembers.length > 0 ? <p className="text-[13px] text-text-secondary mt-2">Group: {order.groupMembers.join(", ")}</p> : null}

          <div className="flex flex-col gap-2 mt-4">
            {canCancel ? <Button variant="danger" loading={cancelling} onClick={() => void cancel()}>Cancel order</Button> : null}
            <Button variant="secondary" loading={reordering} onClick={() => void reorder()}>Reorder</Button>
            <Link href="/orders" className="text-center text-sm font-semibold text-text-secondary hover:text-text-primary py-1">All orders</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
