"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { apiPatch, apiDelete, apiPost, formatMoney, ApiClientError } from "@/lib/api-client";
import { XIcon, PlusIcon, MinusIcon, TrashIcon, CartIcon, UsersIcon } from "@/components/icons";
import { Button, EmptyState, Spinner } from "@/components/ui";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, refreshCart, user, toast } = useApp();
  const router = useRouter();
  const [busyLine, setBusyLine] = useState<string | null>(null);
  const [groupCode, setGroupCode] = useState("");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setCartOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [cartOpen]);

  if (!cartOpen) return null;

  const lines = cart?.lines ?? [];
  const subtotal = cart?.subtotalCents ?? 0;

  async function changeQty(lineId: string, qty: number) {
    setBusyLine(lineId);
    try {
      await apiPatch(`/api/cart/lines/${lineId}`, { quantity: qty });
      await refreshCart();
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not update cart", "error");
    } finally { setBusyLine(null); }
  }

  async function removeLine(lineId: string) {
    setBusyLine(lineId);
    try {
      await apiDelete(`/api/cart/lines/${lineId}`);
      await refreshCart();
      toast("Removed from cart", "info");
    } catch {
      toast("Could not remove item", "error");
    } finally { setBusyLine(null); }
  }

  async function joinGroup(e: React.FormEvent) {
    e.preventDefault();
    const code = groupCode.trim().toUpperCase();
    if (code.length < 4) { toast("Enter a valid group code", "error"); return; }
    setJoining(true);
    try {
      const group = await apiPost<{ code: string }>("/api/groups/join", { code });
      await refreshCart();
      toast(`Joined group ${group.code}`, "success");
      setCartOpen(false);
      router.push(`/groups/${group.code}`);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : "Could not join group", "error");
    } finally { setJoining(false); }
  }

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Your cart">
      <button aria-label="Close cart" className="absolute inset-0 bg-black/50 anim-fade" onClick={() => setCartOpen(false)} />
      <aside className="absolute right-0 top-0 h-full w-[min(92vw,400px)] bg-bg-raised shadow-pop anim-drawer flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-bold">Your cart</h2>
          <button aria-label="Close cart" onClick={() => setCartOpen(false)} className="w-9 h-9 rounded-full hover:bg-bg-hover flex items-center justify-center"><XIcon size={20} /></button>
        </div>

        {!user ? (
          <div className="flex-1 flex flex-col">
            <EmptyState
              icon={<CartIcon size={28} />}
              title="Log in to see your cart"
              body="Your cart is saved to your account so you can check out from any device."
              action={<Link href="/login"><Button>Log in</Button></Link>}
            />
          </div>
        ) : lines.length === 0 ? (
          <div className="flex-1 overflow-y-auto">
            <EmptyState
              icon={<CartIcon size={28} />}
              title="Your cart is empty"
              body="Add items from a restaurant menu to get started."
              action={<Button onClick={() => setCartOpen(false)}>Browse restaurants</Button>}
            />
            <div className="px-5 pb-6">
              <form onSubmit={joinGroup} className="border border-border-subtle rounded-xl p-4">
                <p className="font-bold text-sm flex items-center gap-2"><UsersIcon size={17} className="text-accent" /> Join a group order</p>
                <p className="text-[13px] text-text-secondary mt-1">Have a code from a friend? Join their cart and add your items.</p>
                <div className="flex gap-2 mt-3">
                  <input value={groupCode} onChange={(e) => setGroupCode(e.target.value.toUpperCase())} placeholder="GROUP CODE" aria-label="Group code" className="flex-1 h-10 px-3 rounded-lg border border-border-subtle text-sm uppercase tracking-widest focus:outline-none focus:border-text-primary min-w-0" />
                  <Button type="submit" size="sm" className="h-10 shrink-0" loading={joining}>Join</Button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <>
            <div className="px-5 py-3 border-b border-border-subtle bg-bg-panel">
              <p className="font-bold text-sm truncate">{cart?.restaurantName}</p>
              {cart?.groupId ? <p className="text-[12px] text-accent font-semibold flex items-center gap-1 mt-0.5"><UsersIcon size={13} /> Group order — host checks out</p> : null}
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3">
              <ul className="divide-y divide-border-subtle">
                {lines.map((l) => (
                  <li key={l._id} className="py-3.5 flex gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm leading-snug">{l.name}</p>
                      {l.options.length > 0 ? (
                        <p className="text-[12px] text-text-muted mt-0.5">{l.options.map((o) => o.optionName).join(", ")}</p>
                      ) : null}
                      {l.specialInstructions ? <p className="text-[12px] text-text-muted italic mt-0.5">“{l.specialInstructions}”</p> : null}
                      {l.addedBy ? <p className="text-[11px] text-accent font-semibold mt-0.5">Added by {l.addedBy}</p> : null}
                      <p className="text-sm font-semibold mt-1.5">{formatMoney(l.unitPriceCents * l.quantity)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center border border-border-subtle rounded-full overflow-hidden">
                        <button aria-label={`Decrease quantity of ${l.name}`} disabled={busyLine === l._id} onClick={() => void changeQty(l._id, l.quantity - 1)} className="w-8 h-8 flex items-center justify-center hover:bg-bg-hover disabled:opacity-40"><MinusIcon size={15} /></button>
                        <span className="w-7 text-center text-sm font-bold" aria-live="polite">{busyLine === l._id ? <Spinner size={13} /> : l.quantity}</span>
                        <button aria-label={`Increase quantity of ${l.name}`} disabled={busyLine === l._id} onClick={() => void changeQty(l._id, l.quantity + 1)} className="w-8 h-8 flex items-center justify-center hover:bg-bg-hover disabled:opacity-40"><PlusIcon size={15} /></button>
                      </div>
                      <button aria-label={`Remove ${l.name}`} disabled={busyLine === l._id} onClick={() => void removeLine(l._id)} className="text-text-muted hover:text-danger p-1 rounded-full hover:bg-bg-hover disabled:opacity-40"><TrashIcon size={16} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-t border-border-subtle px-5 py-4 space-y-3 bg-bg-raised">
              <div className="flex justify-between text-sm">
                <span className="text-text-secondary">Subtotal</span>
                <span className="font-bold">{formatMoney(subtotal)}</span>
              </div>
              <p className="text-[12px] text-text-muted">Delivery fee, service fee, tax and tip calculated at checkout.</p>
              <Button className="w-full" size="lg" onClick={() => { setCartOpen(false); router.push("/checkout"); }}>
                Go to checkout
              </Button>
              <button onClick={() => setCartOpen(false)} className="w-full text-center text-sm font-semibold text-text-secondary hover:text-text-primary py-1">
                Continue browsing
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
