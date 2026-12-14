"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiPost, formatMoney, ApiClientError } from "@/lib/api-client";
import { Modal, Button, Textarea, Badge } from "@/components/ui";
import { PlusIcon, MinusIcon, FlameIcon, LeafIcon, HeartIcon } from "@/components/icons";

export interface ModifierOption { name: string; priceDeltaCents: number }
export interface ModifierGroup { name: string; required: boolean; multi: boolean; options: ModifierOption[] }
export interface MenuItemData {
  _id: string;
  restaurantId: string;
  category: string;
  name: string;
  description: string;
  priceCents: number;
  gradient: string;
  isSoldOut: boolean;
  isPopular: boolean;
  calories: number;
  proteinGrams: number;
  allergens: string[];
  tags: string[];
  modifiers: ModifierGroup[];
  isFavorite?: boolean;
}

export function ItemModal({ item, restaurantId, restaurantName, open, onClose }: {
  item: MenuItemData | null;
  restaurantId: string;
  restaurantName: string;
  open: boolean;
  onClose: () => void;
}) {
  const { user, refreshCart, setCartOpen, toast } = useApp();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fav, setFav] = useState(false);
  const [favBusy, setFavBusy] = useState(false);

  useEffect(() => {
    if (!open || !item) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      setQty(1);
      setInstructions("");
      setSelected({});
      setError(null);
      setFav(Boolean(item.isFavorite));
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, item]);

  async function toggleFav() {
    if (!item) return;
    if (!user) { toast("Log in to save favorite dishes", "info"); return; }
    setFavBusy(true);
    const next = !fav;
    setFav(next);
    try {
      const res = await apiPost<{ isFavorite: boolean }>("/api/favorites", { menuItemId: item._id });
      setFav(res.isFavorite);
      toast(res.isFavorite ? `Saved ${item.name} to Favorites` : `Removed ${item.name} from Favorites`, res.isFavorite ? "success" : "info");
    } catch {
      setFav(!next);
      toast("Could not update favorite", "error");
    } finally { setFavBusy(false); }
  }

  const unitPrice = useMemo(() => {
    if (!item) return 0;
    let delta = 0;
    for (const group of item.modifiers ?? []) {
      for (const optName of selected[group.name] ?? []) {
        const opt = group.options.find((o) => o.name === optName);
        if (opt) delta += opt.priceDeltaCents;
      }
    }
    return item.priceCents + delta;
  }, [item, selected]);

  if (!item) return null;

  function toggleOption(group: ModifierGroup, optionName: string) {
    setSelected((prev) => {
      const current = prev[group.name] ?? [];
      if (group.multi) {
        const next = current.includes(optionName) ? current.filter((o) => o !== optionName) : [...current, optionName];
        return { ...prev, [group.name]: next };
      }
      return { ...prev, [group.name]: current.includes(optionName) ? [] : [optionName] };
    });
  }

  async function addToCart(replaceCart: boolean) {
    if (!user) {
      onClose();
      router.push("/login?next=" + encodeURIComponent(window.location.pathname));
      return;
    }
    setSaving(true);
    setError(null);
    const options: { groupName: string; optionName: string; priceDeltaCents: number }[] = [];
    for (const group of item!.modifiers ?? []) {
      for (const optName of selected[group.name] ?? []) {
        const opt = group.options.find((o) => o.name === optName);
        if (opt) options.push({ groupName: group.name, optionName: optName, priceDeltaCents: opt.priceDeltaCents });
      }
    }
    try {
      await apiPost("/api/cart", {
        restaurantId,
        menuItemId: item!._id,
        quantity: qty,
        options,
        specialInstructions: instructions.trim(),
        replaceCart,
      });
      await refreshCart();
      onClose();
      toast(`Added ${qty} × ${item!.name}`, "success");
      setCartOpen(true);
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 409) {
        setError(`Your cart has items from another restaurant. Start a new cart from ${restaurantName} to add this item?`);
      } else {
        setError(e instanceof ApiClientError ? e.message : "Could not add to cart");
      }
    } finally { setSaving(false); }
  }

  return (
    <Modal open={open} onClose={onClose} wide>
      <div className="relative h-44 sm:h-52" style={{ background: item.gradient }} aria-hidden="true">
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-white font-black text-3xl drop-shadow px-6 text-center">{item.name}</span>
        </div>
        {item.isPopular ? <span className="absolute top-3 left-3"><Badge tone="accent">Popular</Badge></span> : null}
      </div>
      <div className="px-5 sm:px-6 py-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[22px] font-bold leading-tight">{item.name}</h2>
          <button
            type="button"
            onClick={() => void toggleFav()}
            disabled={favBusy}
            aria-pressed={fav}
            aria-label={fav ? `Remove ${item.name} from favorite dishes` : `Save ${item.name} as a favorite dish`}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow transition-all active:scale-90 disabled:opacity-50 ${fav ? "bg-accent text-white" : "bg-bg-panel text-text-primary hover:bg-bg-hover"}`}
          >
            <HeartIcon size={19} filled={fav} />
          </button>
        </div>
        <p className="text-text-secondary text-sm mt-1.5">{item.description}</p>

        {(item.calories > 0 || item.proteinGrams > 0 || item.allergens.length > 0) ? (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {item.calories > 0 ? <Badge><FlameIcon size={11} /> {item.calories} cal</Badge> : null}
            {item.proteinGrams > 0 ? <Badge>{item.proteinGrams}g protein</Badge> : null}
            {item.tags.includes("vegetarian") ? <Badge tone="success"><LeafIcon size={11} /> Vegetarian</Badge> : null}
            {item.tags.includes("vegan") ? <Badge tone="success"><LeafIcon size={11} /> Vegan</Badge> : null}
            {item.tags.includes("spicy") ? <Badge tone="warning">Spicy</Badge> : null}
            {item.allergens.map((a) => <Badge key={a} tone="warning">Contains {a}</Badge>)}
          </div>
        ) : null}

        {(item.modifiers ?? []).map((group) => (
          <fieldset key={group.name} className="mt-6">
            <legend className="flex items-center gap-2 font-bold text-[15px]">
              {group.name}
              {group.required ? <Badge tone="danger">Required</Badge> : <span className="text-[12px] font-medium text-text-muted">Optional</span>}
            </legend>
            <p className="text-[12px] text-text-muted mt-0.5">{group.multi ? "Choose as many as you like" : "Choose one"}</p>
            <div className="mt-2.5 divide-y divide-border-subtle border border-border-subtle rounded-xl overflow-hidden">
              {group.options.map((opt) => {
                const checked = (selected[group.name] ?? []).includes(opt.name);
                return (
                  <label key={opt.name} className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${checked ? "bg-accent-soft" : "hover:bg-bg-hover"}`}>
                    <input
                      type={group.multi ? "checkbox" : "radio"}
                      name={group.name}
                      checked={checked}
                      onChange={() => toggleOption(group, opt.name)}
                      className="w-4.5 h-4.5 accent-[#eb1700] w-[18px] h-[18px]"
                    />
                    <span className="flex-1 text-sm font-medium">{opt.name}</span>
                    <span className="text-sm text-text-secondary">{opt.priceDeltaCents > 0 ? `+${formatMoney(opt.priceDeltaCents)}` : opt.priceDeltaCents < 0 ? `−${formatMoney(-opt.priceDeltaCents)}` : "Included"}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="mt-6">
          <label htmlFor="item-instructions" className="text-sm font-bold">Special instructions</label>
          <Textarea id="item-instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Anything we should know? Allergies, spice level…" rows={2} className="mt-2" maxLength={300} />
        </div>

        {error ? (
          <div className="mt-4 bg-danger-soft text-danger text-sm font-medium rounded-xl px-4 py-3 flex flex-col gap-2" role="alert">
            <span>{error}</span>
            {error.includes("another restaurant") ? (
              <Button size="sm" variant="danger" className="self-start" loading={saving} onClick={() => void addToCart(true)}>Start new cart</Button>
            ) : null}
          </div>
        ) : null}

        <div className="mt-6 flex items-center gap-3 sticky bottom-0 bg-bg-raised py-2">
          <div className="flex items-center border border-border-subtle rounded-full">
            <button aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-10 h-11 flex items-center justify-center hover:bg-bg-hover rounded-l-full disabled:opacity-40" disabled={qty <= 1}><MinusIcon size={16} /></button>
            <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
            <button aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(50, q + 1))} className="w-10 h-11 flex items-center justify-center hover:bg-bg-hover rounded-r-full"><PlusIcon size={16} /></button>
          </div>
          <Button className="flex-1" size="lg" loading={saving} disabled={item.isSoldOut} onClick={() => void addToCart(false)}>
            {item.isSoldOut ? "Sold out" : `Add to cart · ${formatMoney(unitPrice * qty)}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
