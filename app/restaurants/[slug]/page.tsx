"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiGet, apiPost, formatMoney } from "@/lib/api-client";
import { useApp } from "@/lib/app-context";
import { ItemModal, type MenuItemData } from "@/components/ItemModal";
import { MenuItemSkeleton, ErrorState, Badge, Button } from "@/components/ui";
import { StarIcon, ClockIcon, TagIcon, HeartIcon, PlusIcon, FlameIcon, LeafIcon, MapPinIcon, UsersIcon } from "@/components/icons";

interface RestaurantDetail {
  _id: string;
  slug: string;
  name: string;
  cuisine: string;
  description: string;
  addressLine: string;
  rating: number;
  ratingCount: number;
  deliveryFeeCents: number;
  serviceFeePct: number;
  minOrderCents: number;
  etaMinMinutes: number;
  etaMaxMinutes: number;
  distanceMiles: number;
  gradient: string;
  promoText: string;
  promoPctOff: number;
  isOpen: boolean;
  isFavorite: boolean;
}

interface DetailResponse {
  restaurant: RestaurantDetail;
  categories: string[];
  items: MenuItemData[];
}

export default function RestaurantPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { user, toast, cart } = useApp();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<MenuItemData | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [allergenFilter, setAllergenFilter] = useState<string>("");
  const [vegOnly, setVegOnly] = useState(false);
  const [fav, setFav] = useState(false);
  const [groupBusy, setGroupBusy] = useState(false);
  const sectionRefs = useRef<Map<string, HTMLElement>>(new Map());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<DetailResponse>(`/api/restaurants/${slug}`);
      setData(res);
      setFav(res.restaurant.isFavorite);
      setActiveCategory(res.categories[0] ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load restaurant");
    } finally { setLoading(false); }
  }, [slug]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const visibleItems = useMemo(() => {
    if (!data) return [];
    return data.items.filter((it) => {
      if (allergenFilter && it.allergens.includes(allergenFilter)) return false;
      if (vegOnly && !it.tags.includes("vegetarian") && !it.tags.includes("vegan")) return false;
      return true;
    });
  }, [data, allergenFilter, vegOnly]);

  const grouped = useMemo(() => {
    const map = new Map<string, MenuItemData[]>();
    for (const it of visibleItems) {
      const arr = map.get(it.category) ?? [];
      arr.push(it);
      map.set(it.category, arr);
    }
    return [...map.entries()];
  }, [visibleItems]);

  function scrollToCategory(cat: string) {
    setActiveCategory(cat);
    sectionRefs.current.get(cat)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function toggleFav() {
    if (!data) return;
    if (!user) { toast("Log in to save favorites", "info"); return; }
    const next = !fav;
    setFav(next);
    try {
      const res = await apiPost<{ isFavorite: boolean }>("/api/favorites", { restaurantId: data.restaurant._id });
      setFav(res.isFavorite);
    } catch {
      setFav(!next);
      toast("Could not update favorite", "error");
    }
  }

  async function startGroupOrder() {
    if (!data) return;
    if (!user) { toast("Log in to start a group order", "info"); return; }
    setGroupBusy(true);
    try {
      const group = await apiPost<{ code: string }>("/api/groups", { restaurantId: data.restaurant._id });
      toast(`Group order created — code ${group.code}`, "success");
      window.location.href = `/groups/${group.code}`;
    } catch {
      toast("Could not create group order", "error");
    } finally { setGroupBusy(false); }
  }

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6" aria-busy="true">
        <div className="skeleton h-44 w-full !rounded-2xl" />
        <div className="skeleton h-8 w-1/3 mt-6" />
        <div className="grid lg:grid-cols-[220px_1fr] gap-8 mt-6">
          <div className="hidden lg:flex flex-col gap-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-9 w-full" />)}</div>
          <div>{Array.from({ length: 4 }).map((_, i) => <MenuItemSkeleton key={i} />)}</div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error ?? "Restaurant not found"} onRetry={() => void load()} />;
  }

  const r = data.restaurant;
  const cartCount = cart?.itemCount ?? 0;
  const cartSubtotal = cart?.subtotalCents ?? 0;

  return (
    <div>
      <div className="h-40 sm:h-52 relative" style={{ background: r.gradient }} aria-hidden="true">
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
        <div className="absolute bottom-4 left-0 right-0">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
            <span className="text-white/85 text-[13px] font-semibold capitalize">{r.cuisine}</span>
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3 py-5 border-b border-border-subtle">
          <div className="min-w-0">
            <h1 className="text-[26px] sm:text-[30px] font-black tracking-tight leading-tight">{r.name}</h1>
            <p className="text-sm text-text-secondary mt-1 max-w-xl">{r.description}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5 text-[13px]">
              <span className="inline-flex items-center gap-1 font-semibold"><StarIcon size={14} filled /> {r.rating.toFixed(1)} <span className="text-text-muted font-normal">({r.ratingCount} ratings)</span></span>
              <span aria-hidden="true" className="text-border-subtle">|</span>
              <span className="inline-flex items-center gap-1"><ClockIcon size={14} /> {r.etaMinMinutes}–{r.etaMaxMinutes} min</span>
              <span aria-hidden="true" className="text-border-subtle">|</span>
              <span>{r.deliveryFeeCents === 0 ? "$0 delivery fee" : `${formatMoney(r.deliveryFeeCents)} delivery fee`}</span>
              <span aria-hidden="true" className="text-border-subtle">|</span>
              <span className="inline-flex items-center gap-1"><MapPinIcon size={14} /> {r.distanceMiles.toFixed(1)} mi</span>
              {r.minOrderCents > 0 ? <><span aria-hidden="true" className="text-border-subtle">|</span><span>{formatMoney(r.minOrderCents)} min</span></> : null}
            </div>
            {r.promoPctOff > 0 && r.promoText ? (
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-bold text-accent bg-accent-soft px-2.5 py-1 rounded-lg"><TagIcon size={14} /> {r.promoText}</p>
            ) : null}
            {!r.isOpen ? (
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-bold text-warning bg-[#fdf3e3] px-2.5 py-1 rounded-lg"><ClockIcon size={14} /> Closed now — you can still schedule an order</p>
            ) : null}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={() => void startGroupOrder()} disabled={groupBusy} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full border border-border-subtle text-sm font-semibold hover:bg-bg-hover disabled:opacity-50 transition-colors">
              <UsersIcon size={17} /> Group order
            </button>
            <button onClick={() => void toggleFav()} aria-pressed={fav} aria-label={fav ? "Remove from favorites" : "Save to favorites"} className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all active:scale-90 ${fav ? "bg-accent text-white border-accent" : "border-border-subtle hover:bg-bg-hover"}`}>
              <HeartIcon size={19} filled={fav} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 py-4" aria-label="Dietary filters">
          <span className="text-[13px] font-semibold text-text-secondary mr-1">Filter menu:</span>
          <select value={allergenFilter} onChange={(e) => setAllergenFilter(e.target.value)} aria-label="Hide items containing allergen" className="h-9 px-3 rounded-full border border-border-subtle text-[13px] font-semibold bg-bg-raised cursor-pointer">
            <option value="">All allergens OK</option>
            {["nuts", "dairy", "gluten", "shellfish", "soy", "egg", "fish", "sesame"].map((a) => <option key={a} value={a}>No {a}</option>)}
          </select>
          <button onClick={() => setVegOnly((v) => !v)} aria-pressed={vegOnly} className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold border transition-colors ${vegOnly ? "bg-success text-white border-success" : "border-border-subtle hover:bg-bg-hover"}`}>
            <LeafIcon size={15} /> Vegetarian &amp; vegan
          </button>
          {(allergenFilter || vegOnly) ? <span className="text-[12px] text-text-muted">{visibleItems.length} of {data.items.length} items shown</span> : null}
        </div>

        <div className="grid lg:grid-cols-[220px_1fr] gap-8 pb-24">
          <nav aria-label="Menu categories" className="hidden lg:block">
            <div className="sticky top-24 flex flex-col gap-0.5">
              {data.categories.map((c) => (
                <button key={c} onClick={() => scrollToCategory(c)} aria-current={activeCategory === c ? "true" : undefined} className={`text-left px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${activeCategory === c ? "bg-bg-panel text-text-primary" : "text-text-secondary hover:bg-bg-hover"}`}>
                  {c}
                </button>
              ))}
            </div>
          </nav>

          <div className="lg:hidden flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1" aria-label="Menu categories">
            {data.categories.map((c) => (
              <button key={c} onClick={() => scrollToCategory(c)} className={`px-3.5 py-2 rounded-full text-[13px] font-semibold whitespace-nowrap border transition-colors ${activeCategory === c ? "bg-text-primary text-white border-text-primary" : "border-border-subtle"}`}>
                {c}
              </button>
            ))}
          </div>

          <div>
            {grouped.length === 0 ? (
              <p className="text-text-secondary py-10 text-center">No items match your dietary filters. <button className="font-bold text-accent hover:underline" onClick={() => { setAllergenFilter(""); setVegOnly(false); }}>Clear filters</button></p>
            ) : grouped.map(([cat, items]) => (
              <section key={cat} ref={(el) => { if (el) sectionRefs.current.set(cat, el); }} className="scroll-mt-28 mb-8" aria-label={cat}>
                <h2 className="text-[20px] font-bold tracking-tight mb-1">{cat}</h2>
                <div>
                  {items.map((item) => (
                    <MenuRow
                      key={item._id}
                      item={item}
                      onOpen={() => setSelectedItem(item)}
                      onFavoriteChange={(itemId, fav) => {
                        setData((prev) => (prev ? { ...prev, items: prev.items.map((it) => (it._id === itemId ? { ...it, isFavorite: fav } : it)) } : prev));
                      }}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      {cartCount > 0 && cart?.restaurantId === r._id ? (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,480px)]">
          <Link href="/checkout" className="flex items-center justify-between bg-accent text-white rounded-full pl-5 pr-2 py-2 shadow-pop font-bold text-sm hover:bg-accent-dark transition-colors">
            <span>View cart · {cartCount} item{cartCount > 1 ? "s" : ""}</span>
            <span className="bg-white text-accent rounded-full px-3.5 py-2">{formatMoney(cartSubtotal)}</span>
          </Link>
        </div>
      ) : null}

      <ItemModal item={selectedItem} restaurantId={r._id} restaurantName={r.name} open={selectedItem !== null} onClose={() => setSelectedItem(null)} />
    </div>
  );
}

function MenuRow({ item, onOpen, onFavoriteChange }: { item: MenuItemData; onOpen: () => void; onFavoriteChange?: (itemId: string, fav: boolean) => void }) {
  const { user, toast } = useApp();
  const [fav, setFav] = useState(Boolean(item.isFavorite));

  async function toggleFav(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { toast("Log in to save favorite dishes", "info"); return; }
    const next = !fav;
    setFav(next);
    try {
      const res = await apiPost<{ isFavorite: boolean }>("/api/favorites", { menuItemId: item._id });
      setFav(res.isFavorite);
      onFavoriteChange?.(item._id, res.isFavorite);
    } catch {
      setFav(!next);
      toast("Could not update favorite", "error");
    }
  }

  return (
    <div className="flex gap-4 py-4 border-b border-border-subtle group">
      <button onClick={onOpen} className="flex-1 min-w-0 text-left" aria-label={`Customize ${item.name}`}>
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-bold text-[15px] leading-snug group-hover:underline">{item.name}</h3>
          {item.isPopular ? <Badge tone="accent">Popular</Badge> : null}
          {item.isSoldOut ? <Badge tone="danger">Sold out</Badge> : null}
          {fav ? <Badge tone="accent"><HeartIcon size={10} filled /> Saved dish</Badge> : null}
        </div>
        <p className="text-[13px] text-text-secondary mt-1 line-clamp-2">{item.description}</p>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <span className="text-sm font-semibold">{formatMoney(item.priceCents)}</span>
          {item.calories > 0 ? <span className="text-[12px] text-text-muted inline-flex items-center gap-0.5"><FlameIcon size={11} /> {item.calories} cal</span> : null}
          {item.tags.includes("vegetarian") || item.tags.includes("vegan") ? <span className="text-[12px] text-success font-semibold inline-flex items-center gap-0.5"><LeafIcon size={11} /> {item.tags.includes("vegan") ? "Vegan" : "Vegetarian"}</span> : null}
          {item.allergens.length > 0 ? <span className="text-[12px] text-text-muted">Contains {item.allergens.join(", ")}</span> : null}
        </div>
      </button>
      <div className="relative shrink-0">
        <button onClick={onOpen} aria-label={`View ${item.name}`} className="block w-[120px] h-[96px] rounded-xl overflow-hidden relative" style={{ background: item.gradient }}>
          <span className="absolute inset-0 flex items-center justify-center text-white font-black text-sm px-2 text-center leading-tight drop-shadow">{item.name}</span>
          {item.isSoldOut ? <span className="absolute inset-0 bg-white/60" /> : null}
        </button>
        <button
          type="button"
          onClick={(e) => void toggleFav(e)}
          aria-pressed={fav}
          aria-label={fav ? `Remove ${item.name} from favorite dishes` : `Save ${item.name} as a favorite dish`}
          className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center shadow transition-all active:scale-90 ${fav ? "bg-accent text-white" : "bg-white/90 text-text-primary hover:bg-white"}`}
        >
          <HeartIcon size={15} filled={fav} />
        </button>
        {!item.isSoldOut ? (
          <button onClick={onOpen} aria-label={`Add ${item.name} to cart`} className="absolute -bottom-2 right-2 w-9 h-9 rounded-full bg-bg-raised shadow-card border border-border-subtle flex items-center justify-center hover:bg-bg-hover active:scale-90 transition-all">
            <PlusIcon size={18} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
