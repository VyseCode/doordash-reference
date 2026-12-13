"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, formatMoney } from "@/lib/api-client";
import { Button, Badge, ErrorState } from "@/components/ui";
import { SparkleIcon, ChevronLeftIcon, WalletIcon, ChartIcon, CheckIcon } from "@/components/icons";

interface OrderLite {
  _id: string;
  seq: number;
  restaurantName: string;
  totalCents: number;
  deliveryFeeCents: number;
  deliveryFeeSavedCents: number;
  status: string;
  createdAt: string;
}

const PASS_PRICE_CENTS = 999; // $9.99/mo simulated

export default function PassPage() {
  const { user, loading: sessionLoading, refreshUser, toast } = useApp();
  const router = useRouter();
  const [orders, setOrders] = useState<OrderLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/account/pass"); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const list = await apiGet<OrderLite[]>("/api/orders");
        if (!cancelled) setOrders(list);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally { if (!cancelled) setLoading(false); }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [user, sessionLoading, router]);

  const stats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const thisMonth = orders.filter((o) => new Date(o.createdAt).getTime() >= monthStart && o.status !== "cancelled");
    const feesPaid = thisMonth.reduce((a, o) => a + o.deliveryFeeCents, 0);
    const feesSaved = thisMonth.reduce((a, o) => a + (o.deliveryFeeSavedCents ?? 0), 0);
    const avgFee = thisMonth.length ? Math.round(feesPaid / Math.max(1, thisMonth.filter((o) => o.deliveryFeeCents > 0).length || 1)) : 299;
    const breakEven = Math.max(1, Math.ceil(PASS_PRICE_CENTS / Math.max(avgFee, 1)));
    const projectedNet = feesSaved - PASS_PRICE_CENTS;
    return { thisMonthCount: thisMonth.length, feesPaid, feesSaved, avgFee, breakEven, projectedNet };
  }, [orders]);

  async function toggle() {
    if (!user) return;
    setBusy(true);
    try {
      await apiPost("/api/me/pass", { active: !user.passActive });
      await refreshUser();
      toast(user.passActive ? "Pass paused — delivery fees apply again" : "Welcome to Dashbite Pass! $0 delivery fees unlocked.", "success");
    } catch {
      toast("Could not update Pass", "error");
    } finally { setBusy(false); }
  }

  if (sessionLoading || loading) {
    return <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-72 w-full !rounded-2xl" /></div>;
  }
  if (!user) return null;
  if (error) return <ErrorState message={error} />;

  const active = Boolean(user.passActive);
  const lifetimeSaved = user.passSavingsCents ?? 0;

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
      <Link href="/account" className="inline-flex items-center gap-1 text-sm font-semibold text-text-secondary hover:text-text-primary"><ChevronLeftIcon size={16} /> Account</Link>

      <section className="rounded-2xl mt-4 px-6 py-7 text-white" style={{ background: "linear-gradient(120deg,#191919,#3f1d1d)" }} aria-label="Dashbite Pass">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 font-black text-[24px] tracking-tight"><SparkleIcon size={24} className="text-amber-400" /> Dashbite Pass</p>
            <p className="text-white/75 text-sm mt-1.5 max-w-md">$0 delivery fees on every order for {formatMoney(PASS_PRICE_CENTS)}/month (simulated). We track every cent you save.</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Badge tone="success">{active ? "Active" : "Not active"}</Badge>
              <Badge tone="neutral">Simulated subscription</Badge>
            </div>
          </div>
          <Button onClick={() => void toggle()} loading={busy} variant={active ? "secondary" : "primary"} size="lg">
            {active ? "Pause Pass" : "Activate Pass"}
          </Button>
        </div>
      </section>

      <div className="grid sm:grid-cols-3 gap-3 mt-5">
        <div className="border border-border-subtle rounded-2xl p-5">
          <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-text-muted"><WalletIcon size={14} /> Lifetime saved</p>
          <p className="text-[28px] font-black mt-1.5">{formatMoney(lifetimeSaved)}</p>
          <p className="text-[13px] text-text-secondary">Delivery fees waived since joining Pass.</p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-5">
          <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-text-muted"><ChartIcon size={14} /> Saved this month</p>
          <p className="text-[28px] font-black mt-1.5">{formatMoney(stats.feesSaved)}</p>
          <p className="text-[13px] text-text-secondary">Across {stats.thisMonthCount} order{stats.thisMonthCount === 1 ? "" : "s"} this month.</p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-5">
          <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-text-muted"><SparkleIcon size={14} /> Break-even</p>
          <p className="text-[28px] font-black mt-1.5">{stats.breakEven} orders</p>
          <p className="text-[13px] text-text-secondary">At your average {formatMoney(stats.avgFee)} fee, Pass pays for itself in {stats.breakEven} orders/month.</p>
        </div>
      </div>

      <section className="border border-border-subtle rounded-2xl p-5 mt-5" aria-label="Savings calculator">
        <h2 className="font-bold text-[16px]">Savings calculator</h2>
        <p className="text-sm text-text-secondary mt-1">
          This month you paid <strong className="text-text-primary">{formatMoney(stats.feesPaid)}</strong> in delivery fees
          {stats.feesSaved > 0 ? <> and saved <strong className="text-success">{formatMoney(stats.feesSaved)}</strong> with Pass</> : null}.
          {stats.projectedNet > 0
            ? <> Pass is netting you <strong className="text-success">+{formatMoney(stats.projectedNet)}</strong> this month.</>
            : <> With {stats.breakEven}+ orders a month, Pass would pay for itself.</>}
        </p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {["$0 delivery fees on every order", "Exclusive member-only offers", "Savings tracked automatically — no codes needed"].map((b) => (
            <li key={b} className="flex items-center gap-2"><CheckIcon size={15} className="text-success shrink-0" /> {b}</li>
          ))}
        </ul>
      </section>

      <section className="border border-border-subtle rounded-2xl p-5 mt-5" aria-label="Recent orders">
        <h2 className="font-bold text-[16px]">Recent orders</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-text-secondary mt-2">No orders yet. <Link href="/" className="font-semibold text-accent hover:underline">Place your first order</Link> to start saving.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle">
            {orders.slice(0, 8).map((o) => (
              <li key={o._id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <Link href={`/orders/${o._id}`} className="font-semibold hover:underline">{o.restaurantName}</Link>
                  <span className="text-text-muted"> · #{o.seq} · {new Date(o.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
                </span>
                <span className="shrink-0 text-right">
                  {o.deliveryFeeSavedCents > 0
                    ? <span className="font-bold text-success">Saved {formatMoney(o.deliveryFeeSavedCents)}</span>
                    : <span className="text-text-secondary">Fee {formatMoney(o.deliveryFeeCents)}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
