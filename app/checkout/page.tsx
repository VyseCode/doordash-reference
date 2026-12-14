"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, formatMoney, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input, Textarea, Badge, EmptyState } from "@/components/ui";
import { MapPinIcon, CardIcon, ClockIcon, ShieldIcon, SparkleIcon, CartIcon, CalendarIcon } from "@/components/icons";

interface Address {
  _id: string;
  label: string;
  street: string;
  apt: string;
  city: string;
  state: string;
  zip: string;
  isDefault: boolean;
}

interface CartRestaurant {
  _id: string;
  name: string;
  addressLine: string;
  supportsPickup: boolean;
  pickupInstructions: string;
  etaMinMinutes: number;
  etaMaxMinutes: number;
  deliveryFeeCents: number;
}

const TEST_CARDS = [
  { label: "Visa · approved", number: "4242 4242 4242 4242" },
  { label: "Mastercard · approved", number: "5555 5555 5555 4444" },
  { label: "Visa · declined", number: "4000 0000 0000 0002" },
];

function slotOptions(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [{ value: "", label: "As soon as possible" }];
  const now = Date.now();
  for (const mins of [30, 60, 90, 120, 180, 240, 1440, 2880]) {
    const d = new Date(now + mins * 60 * 1000);
    const label = mins < 1440
      ? `Today ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
      : d.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
    out.push({ value: d.toISOString(), label: `Schedule · ${label}` });
  }
  return out;
}

export default function CheckoutPage() {
  const { user, loading: sessionLoading, cart, refreshCart, toast } = useApp();
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState("");
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [restaurantInfo, setRestaurantInfo] = useState<CartRestaurant | null>(null);
  const [tipPct, setTipPct] = useState<number | "custom">(15);
  const [customTip, setCustomTip] = useState("");
  const [cardNumber, setCardNumber] = useState(TEST_CARDS[0].number);
  const [expiry, setExpiry] = useState("12/28");
  const [cvc, setCvc] = useState("123");
  const [instructions, setInstructions] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slots = useMemo(() => slotOptions(), []);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/checkout"); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const list = await apiGet<Address[]>("/api/addresses");
        if (cancelled) return;
        setAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def) setAddressId(def._id);
      } catch { /* handled below */ }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [user, sessionLoading, router]);

  // Load the cart restaurant so pickup can show its address/ETA and hide itself when unsupported.
  const cartRestaurantId = cart?.restaurantId ?? null;
  useEffect(() => {
    if (!cartRestaurantId) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await apiGet<{ restaurant: CartRestaurant }>(`/api/restaurants/${cartRestaurantId}`);
        if (!cancelled) setRestaurantInfo(res.restaurant);
      } catch { /* pickup toggle falls back to delivery-only */ }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [cartRestaurantId]);

  const pickupSupported = restaurantInfo?.supportsPickup !== false && !cart?.groupId;

  const subtotal = cart?.subtotalCents ?? 0;
  const tipCents = tipPct === "custom" ? Math.max(0, Math.round(Number(customTip || 0) * 100)) : Math.round((subtotal * tipPct) / 100);
  const passActive = Boolean(user?.passActive);

  async function placeOrder() {
    setError(null);
    if (fulfillment === "delivery" && !addressId) { setError("Choose a delivery address first."); return; }
    if (!cart || cart.lines.length === 0) { setError("Your cart is empty."); return; }
    setPlacing(true);
    try {
      const order = await apiPost<{ _id: string }>("/api/orders", {
        fulfillment,
        ...(fulfillment === "delivery" ? { addressId } : {}),
        tipCents: fulfillment === "pickup" ? 0 : tipCents,
        cardNumber,
        expiry,
        cvc,
        specialInstructions: instructions.trim(),
        ...(scheduledFor ? { scheduledFor } : {}),
        ...(cart.groupId ? { groupId: cart.groupId } : {}),
      });
      await refreshCart();
      toast(scheduledFor ? "Order scheduled!" : "Order placed!");
      router.push(`/orders/${order._id}`);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Could not place order");
    } finally { setPlacing(false); }
  }

  if (sessionLoading) {
    return <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-96 w-full !rounded-2xl" /></div>;
  }
  if (!user) return null;

  if (!cart || cart.lines.length === 0) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <EmptyState icon={<CartIcon size={28} />} title="Your cart is empty" body="Add something delicious before checking out." action={<Link href="/"><Button>Browse restaurants</Button></Link>} />
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-[26px] font-black tracking-tight">Checkout</h1>
      <p className="text-sm text-text-secondary mt-1">From <span className="font-bold text-text-primary">{cart.restaurantName}</span>{cart.groupId ? " · group order (host checkout)" : ""}</p>

      <div className="grid lg:grid-cols-[1fr_380px] gap-8 mt-6 items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <section className="border border-border-subtle rounded-2xl p-5" aria-label="Fulfillment">
            <h2 className="font-bold text-[16px] flex items-center gap-2"><MapPinIcon size={19} className="text-accent" /> How do you want it?</h2>
            <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Fulfillment method">
              <button type="button" role="radio" aria-checked={fulfillment === "delivery"} onClick={() => setFulfillment("delivery")} className={`h-11 rounded-xl text-sm font-bold border transition-colors ${fulfillment === "delivery" ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
                Delivery
              </button>
              <button type="button" role="radio" aria-checked={fulfillment === "pickup"} disabled={!pickupSupported} onClick={() => setFulfillment("pickup")} className={`h-11 rounded-xl text-sm font-bold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${fulfillment === "pickup" ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
                Pickup · $0 fee
              </button>
            </div>
            {cart?.groupId ? <p className="text-[12px] text-text-muted mt-2">Group orders are delivery-only — the host delivers to one address.</p> : null}
            {restaurantInfo && !restaurantInfo.supportsPickup ? <p className="text-[12px] text-text-muted mt-2">{restaurantInfo.name} doesn&apos;t offer pickup.</p> : null}
          </section>

          {fulfillment === "pickup" ? (
            <section className="border border-border-subtle rounded-2xl p-5" aria-label="Pickup details">
              <h2 className="font-bold text-[16px] flex items-center gap-2"><MapPinIcon size={19} className="text-accent" /> Pickup at {restaurantInfo?.name ?? cart.restaurantName}</h2>
              <p className="text-sm text-text-secondary mt-2">{restaurantInfo?.addressLine || "Restaurant address shown on your order."}</p>
              <p className="text-sm font-semibold mt-1.5 flex items-center gap-1.5"><ClockIcon size={15} className="text-accent" /> Ready in ~{restaurantInfo?.etaMinMinutes ?? 15} min</p>
              {restaurantInfo?.pickupInstructions ? <p className="text-[13px] text-text-secondary mt-1.5">{restaurantInfo.pickupInstructions}</p> : null}
              <p className="text-[12px] text-text-muted mt-2">No delivery fee and no address needed — you&apos;ll get a pickup code to show at the counter.</p>
            </section>
          ) : (
          <section className="border border-border-subtle rounded-2xl p-5" aria-label="Delivery address">
            <h2 className="font-bold text-[16px] flex items-center gap-2"><MapPinIcon size={19} className="text-accent" /> Delivery address</h2>
            {addresses.length === 0 ? (
              <div className="mt-3">
                <p className="text-sm text-text-secondary">You don&apos;t have any addresses yet.</p>
                <Link href="/account/addresses" className="inline-flex mt-2"><Button variant="secondary" size="sm">Add an address</Button></Link>
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Delivery address">
                {addresses.map((a) => (
                  <label key={a._id} className={`flex items-start gap-3 border rounded-xl px-4 py-3 cursor-pointer transition-colors ${addressId === a._id ? "border-text-primary bg-bg-panel" : "border-border-subtle hover:bg-bg-hover"}`}>
                    <input type="radio" name="address" checked={addressId === a._id} onChange={() => setAddressId(a._id)} className="mt-1 accent-[#eb1700] w-4 h-4" />
                    <span>
                      <span className="font-bold text-sm">{a.label} {a.isDefault ? <Badge tone="success">Default</Badge> : null}</span>
                      <span className="block text-[13px] text-text-secondary">{a.street}{a.apt ? `, ${a.apt}` : ""}, {a.city}, {a.state} {a.zip}</span>
                    </span>
                  </label>
                ))}
                <Link href="/account/addresses" className="text-sm font-semibold text-accent hover:underline mt-1">+ Add another address</Link>
              </div>
            )}
          </section>
          )}

          <section className="border border-border-subtle rounded-2xl p-5" aria-label="Delivery time">
            <h2 className="font-bold text-[16px] flex items-center gap-2"><CalendarIcon size={19} className="text-accent" /> Delivery time</h2>
            <p className="text-[13px] text-text-secondary mt-1">Schedule ahead — your order fires at the chosen time (simulated).</p>
            <div className="mt-3">
              <label htmlFor="slot" className="sr-only">Delivery time slot</label>
              <select id="slot" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} className="w-full h-11 px-3.5 rounded-lg border border-border-subtle bg-bg-raised text-sm cursor-pointer">
                {slots.map((s) => <option key={s.value || "asap"} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            {scheduledFor ? <p className="mt-2"><Badge tone="accent"><ClockIcon size={11} /> Scheduled — restaurant confirms at your slot</Badge></p> : null}
          </section>

          <section className="border border-border-subtle rounded-2xl p-5" aria-label="Payment">
            <h2 className="font-bold text-[16px] flex items-center gap-2"><CardIcon size={19} className="text-accent" /> Payment <Badge tone="warning">Simulated</Badge></h2>
            <p className="text-[13px] text-text-secondary mt-1">Test cards only — no real charge. Pick one or type your own:</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {TEST_CARDS.map((c) => (
                <button key={c.number} type="button" onClick={() => setCardNumber(c.number)} aria-pressed={cardNumber === c.number} className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors ${cardNumber === c.number ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
                  {c.label} · {c.number}
                </button>
              ))}
            </div>
            <div className="grid sm:grid-cols-[1fr_110px_90px] gap-3 mt-4">
              <Field label="Card number" htmlFor="card-number">
                <Input id="card-number" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} inputMode="numeric" autoComplete="cc-number" />
              </Field>
              <Field label="Expiry" htmlFor="card-expiry">
                <Input id="card-expiry" value={expiry} onChange={(e) => setExpiry(e.target.value)} placeholder="MM/YY" autoComplete="cc-exp" />
              </Field>
              <Field label="CVC" htmlFor="card-cvc">
                <Input id="card-cvc" value={cvc} onChange={(e) => setCvc(e.target.value)} inputMode="numeric" autoComplete="cc-csc" />
              </Field>
            </div>
            <p className="flex items-center gap-1.5 text-[12px] text-text-muted mt-3"><ShieldIcon size={13} /> Simulated processor — use 4242… to approve, 4000…0002 to see a decline.</p>
          </section>

          {fulfillment === "delivery" ? (
          <section className="border border-border-subtle rounded-2xl p-5" aria-label="Tip">
            <h2 className="font-bold text-[16px]">Tip your dasher</h2>
            <div className="flex flex-wrap gap-2 mt-3" role="radiogroup" aria-label="Tip amount">
              {[0, 10, 15, 20, 25].map((pct) => (
                <button key={pct} type="button" role="radio" aria-checked={tipPct === pct} onClick={() => setTipPct(pct)} className={`h-10 px-4 rounded-full text-sm font-bold border transition-colors ${tipPct === pct ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
                  {pct === 0 ? "No tip" : `${pct}% · ${formatMoney(Math.round((subtotal * pct) / 100))}`}
                </button>
              ))}
              <button type="button" role="radio" aria-checked={tipPct === "custom"} onClick={() => setTipPct("custom")} className={`h-10 px-4 rounded-full text-sm font-bold border transition-colors ${tipPct === "custom" ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
                Custom
              </button>
            </div>
            {tipPct === "custom" ? (
              <div className="mt-3 max-w-[180px]">
                <Field label="Custom tip ($)" htmlFor="custom-tip">
                  <Input id="custom-tip" type="number" min="0" step="0.50" value={customTip} onChange={(e) => setCustomTip(e.target.value)} placeholder="5.00" />
                </Field>
              </div>
            ) : null}
            <div className="mt-4">
              <Field label="Delivery instructions (optional)" htmlFor="checkout-instructions">
                <Textarea id="checkout-instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={2} placeholder="Leave at door, ring twice…" maxLength={300} />
              </Field>
            </div>
          </section>
          ) : (
            <section className="border border-border-subtle rounded-2xl p-5" aria-label="Pickup notes">
              <h2 className="font-bold text-[16px]">Pickup notes (optional)</h2>
              <p className="text-[13px] text-text-secondary mt-1">No dasher to tip on pickup — these notes go to the restaurant.</p>
              <div className="mt-3">
                <Field label="Notes for the restaurant" htmlFor="pickup-instructions">
                  <Textarea id="pickup-instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={2} placeholder="Extra napkins, name on the bag…" maxLength={300} />
                </Field>
              </div>
            </section>
          )}
        </div>

        <aside className="border border-border-subtle rounded-2xl p-5 lg:sticky lg:top-24 bg-bg-raised" aria-label="Order summary">
          <h2 className="font-bold text-[16px]">Order summary</h2>
          <ul className="mt-3 divide-y divide-border-subtle">
            {cart.lines.map((l) => (
              <li key={l._id} className="py-2.5 flex justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">{l.quantity} × {l.name}</span>
                  {l.options.length > 0 ? <span className="block text-[12px] text-text-muted">{l.options.map((o) => o.optionName).join(", ")}</span> : null}
                  {l.addedBy ? <span className="block text-[11px] text-accent font-semibold">{l.addedBy}</span> : null}
                </span>
                <span className="font-semibold shrink-0">{formatMoney(l.unitPriceCents * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 text-sm border-t border-border-subtle pt-3">
            <div className="flex justify-between"><dt className="text-text-secondary">Subtotal</dt><dd className="font-semibold">{formatMoney(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-text-secondary">{fulfillment === "pickup" ? "Pickup fee" : "Delivery fee"}</dt><dd className="font-semibold">{fulfillment === "pickup" ? <span className="text-success">$0.00 pickup</span> : passActive ? <span className="text-success">$0.00 with Pass</span> : "Calculated on order"}</dd></div>
            {fulfillment === "delivery" ? <div className="flex justify-between"><dt className="text-text-secondary">Tip</dt><dd className="font-semibold">{formatMoney(tipCents)}</dd></div> : null}
          </dl>
          {fulfillment === "pickup" ? (
            <p className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-success bg-success-soft rounded-lg px-3 py-2"><SparkleIcon size={14} /> Pickup is always free — no delivery fee, no tip needed</p>
          ) : passActive ? (
            <p className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-success bg-success-soft rounded-lg px-3 py-2"><SparkleIcon size={14} /> Dashbite Pass: delivery fee waived</p>
          ) : (
            <Link href="/account/pass" className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-accent bg-accent-soft rounded-lg px-3 py-2 hover:underline"><SparkleIcon size={14} /> Pass members pay $0 delivery fees</Link>
          )}
          {error ? <p className="mt-3 text-sm text-danger font-medium bg-danger-soft rounded-lg px-3 py-2.5" role="alert">{error}</p> : null}
          <Button className="w-full mt-4" size="lg" loading={placing} onClick={() => void placeOrder()}>
            {scheduledFor ? "Schedule order" : "Place order"}
          </Button>
          <p className="text-[12px] text-text-muted text-center mt-2.5">Simulated payment — no real charge will occur.</p>
        </aside>
      </div>
    </div>
  );
}
