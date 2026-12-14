"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, apiPatch, apiDelete, formatMoney, ApiClientError } from "@/lib/api-client";
import { RestaurantCard, type RestaurantSummary } from "@/components/RestaurantCard";
import { Button, Badge, EmptyState, ErrorState, RestaurantCardSkeleton, Modal, Field, Input } from "@/components/ui";
import { HeartIcon, PlusIcon, EditIcon, TrashIcon } from "@/components/icons";

interface FavoriteRestaurant extends RestaurantSummary {
  collection?: string;
}

interface FavoriteDish {
  _id: string;
  name: string;
  description: string;
  priceCents: number;
  gradient: string;
  isSoldOut: boolean;
  isPopular: boolean;
  restaurantId: string;
  collection?: string;
  restaurant: { _id: string; name: string; slug: string; cuisine: string; gradient: string } | null;
}

interface CollectionInfo {
  collection: string;
  restaurantCount: number;
  itemCount: number;
}

const DEFAULT_COLLECTION = "Favorites";

export default function FavoritesPage() {
  const { user, loading: sessionLoading, toast, refreshCart, setCartOpen } = useApp();
  const router = useRouter();
  const [restaurants, setRestaurants] = useState<FavoriteRestaurant[]>([]);
  const [dishes, setDishes] = useState<FavoriteDish[]>([]);
  const [collections, setCollections] = useState<CollectionInfo[]>([]);
  const [active, setActive] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newCollection, setNewCollection] = useState("");
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [busyDish, setBusyDish] = useState<string | null>(null);

  async function loadAll() {
    const [rests, items, cols] = await Promise.all([
      apiGet<FavoriteRestaurant[]>("/api/favorites"),
      apiGet<FavoriteDish[]>("/api/favorites?view=items"),
      apiGet<CollectionInfo[]>("/api/favorites?view=collections"),
    ]);
    setRestaurants(rests);
    setDishes(items);
    setCollections(cols);
  }

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/favorites"); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        await loadAll();
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load favorites");
      } finally { if (!cancelled) setLoading(false); }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, sessionLoading, router]);

  const collectionNames = useMemo(() => {
    const names = new Set<string>([DEFAULT_COLLECTION]);
    for (const c of collections) names.add(c.collection);
    for (const r of restaurants) names.add(r.collection ?? DEFAULT_COLLECTION);
    for (const d of dishes) names.add(d.collection ?? DEFAULT_COLLECTION);
    return [...names].sort((a, b) => (a === DEFAULT_COLLECTION ? -1 : b === DEFAULT_COLLECTION ? 1 : a.localeCompare(b)));
  }, [collections, restaurants, dishes]);

  const visibleRestaurants = active === "all" ? restaurants : restaurants.filter((r) => (r.collection ?? DEFAULT_COLLECTION) === active);
  const visibleDishes = active === "all" ? dishes : dishes.filter((d) => (d.collection ?? DEFAULT_COLLECTION) === active);

  async function createCollection() {
    const name = newCollection.trim();
    if (!name) return;
    setCreating(true);
    try {
      await apiPost("/api/favorites/collections", { name });
      setNewCollection("");
      await loadAll();
      setActive(name);
      toast(`Collection "${name}" created`);
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not create collection", "error");
    } finally { setCreating(false); }
  }

  async function submitRename() {
    if (!renaming) return;
    const to = renameValue.trim();
    if (!to || to === renaming) { setRenaming(null); return; }
    try {
      await apiPatch("/api/favorites/collections", { from: renaming, to });
      setActive(to);
      setRenaming(null);
      await loadAll();
      toast(`Renamed to "${to}"`);
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not rename collection", "error");
    }
  }

  async function removeCollection(name: string) {
    try {
      const res = await apiDelete<{ moved: number }>(`/api/favorites/collections?name=${encodeURIComponent(name)}`);
      setActive("all");
      await loadAll();
      toast(res.moved > 0 ? `Collection deleted — ${res.moved} favorite${res.moved === 1 ? "" : "s"} moved to ${DEFAULT_COLLECTION}` : "Collection deleted", "info");
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not delete collection", "error");
    }
  }

  async function moveRestaurant(r: FavoriteRestaurant, toCollection: string) {
    try {
      await apiPost("/api/favorites/move", { restaurantId: r._id, collection: r.collection ?? DEFAULT_COLLECTION, toCollection });
      await loadAll();
      toast(`Moved to "${toCollection}"`);
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not move favorite", "error");
    }
  }

  async function moveDish(d: FavoriteDish, toCollection: string) {
    try {
      await apiPost("/api/favorites/move", { menuItemId: d._id, collection: d.collection ?? DEFAULT_COLLECTION, toCollection });
      await loadAll();
      toast(`Moved to "${toCollection}"`);
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not move favorite", "error");
    }
  }

  async function unfavoriteDish(d: FavoriteDish) {
    try {
      await apiPost("/api/favorites", { menuItemId: d._id, collection: d.collection ?? DEFAULT_COLLECTION });
      setDishes((prev) => prev.filter((x) => !(x._id === d._id && (x.collection ?? DEFAULT_COLLECTION) === (d.collection ?? DEFAULT_COLLECTION))));
      await loadAll();
    } catch {
      toast("Could not update favorite", "error");
    }
  }

  async function addDishToCart(d: FavoriteDish) {
    if (!d.restaurant) return;
    setBusyDish(d._id);
    try {
      await apiPost("/api/cart", {
        restaurantId: d.restaurant._id,
        menuItemId: d._id,
        quantity: 1,
        options: [],
        specialInstructions: "",
        replaceCart: true,
      });
      await refreshCart();
      toast(`Added ${d.name} to cart`);
      setCartOpen(true);
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not add to cart", "error");
    } finally { setBusyDish(null); }
  }

  if (sessionLoading || loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}
      </div>
    );
  }
  if (!user) return null;
  if (error) return <ErrorState message={error} />;

  const isEmpty = restaurants.length === 0 && dishes.length === 0;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-[26px] font-black tracking-tight">Favorites</h1>
      <p className="text-sm text-text-secondary mt-1">Your saved restaurants and dishes, organized into collections.</p>

      {isEmpty ? (
        <EmptyState icon={<HeartIcon size={28} />} title="No favorites yet" body="Tap the heart on any restaurant or dish to save it here for quick reordering." action={<Link href="/"><Button>Discover restaurants</Button></Link>} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 mt-6" role="tablist" aria-label="Favorite collections">
            <button type="button" role="tab" aria-selected={active === "all"} onClick={() => setActive("all")} className={`h-9 px-4 rounded-full text-sm font-bold border transition-colors ${active === "all" ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
              All · {restaurants.length + dishes.length}
            </button>
            {collectionNames.map((name) => {
              const count = restaurants.filter((r) => (r.collection ?? DEFAULT_COLLECTION) === name).length + dishes.filter((d) => (d.collection ?? DEFAULT_COLLECTION) === name).length;
              return (
                <span key={name} className="inline-flex items-center gap-1">
                  <button type="button" role="tab" aria-selected={active === name} onClick={() => setActive(name)} className={`h-9 px-4 rounded-full text-sm font-bold border transition-colors ${active === name ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
                    {name} · {count}
                  </button>
                  {name !== DEFAULT_COLLECTION ? (
                    <>
                      <button type="button" aria-label={`Rename ${name}`} onClick={() => { setRenaming(name); setRenameValue(name); }} className="w-8 h-8 rounded-full hover:bg-bg-hover flex items-center justify-center text-text-secondary"><EditIcon size={14} /></button>
                      <button type="button" aria-label={`Delete ${name}`} onClick={() => void removeCollection(name)} className="w-8 h-8 rounded-full hover:bg-danger-soft hover:text-danger flex items-center justify-center text-text-secondary"><TrashIcon size={14} /></button>
                    </>
                  ) : null}
                </span>
              );
            })}
          </div>

          <form className="flex gap-2 mt-4 max-w-md" onSubmit={(e) => { e.preventDefault(); void createCollection(); }}>
            <Field label="New collection" htmlFor="new-collection">
              <Input id="new-collection" value={newCollection} onChange={(e) => setNewCollection(e.target.value)} placeholder="Weeknight go-tos" maxLength={40} />
            </Field>
            <Button type="submit" size="sm" className="self-end" loading={creating} disabled={!newCollection.trim()}><PlusIcon size={15} /> Create</Button>
          </form>
          <p className="text-[12px] text-text-muted mt-1.5">Deleting a collection moves its favorites back to “{DEFAULT_COLLECTION}” — nothing is lost.</p>

          {visibleDishes.length > 0 ? (
            <section className="mt-8" aria-label="Saved dishes">
              <h2 className="text-[19px] font-bold tracking-tight">Saved dishes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                {visibleDishes.map((d) => (
                  <article key={`${d._id}-${d.collection ?? DEFAULT_COLLECTION}`} className="border border-border-subtle rounded-2xl overflow-hidden flex flex-col">
                    <div className="relative h-28" style={{ background: d.gradient }} aria-hidden="true">
                      <span className="absolute inset-0 flex items-center justify-center text-white font-black text-lg px-4 text-center drop-shadow">{d.name}</span>
                      {d.isPopular ? <span className="absolute top-2.5 left-2.5"><Badge tone="accent">Popular</Badge></span> : null}
                      {d.isSoldOut ? <span className="absolute top-2.5 right-2.5"><Badge tone="danger">Sold out</Badge></span> : null}
                    </div>
                    <div className="p-4 flex flex-col gap-1.5 flex-1">
                      <p className="font-bold leading-snug">{d.name}</p>
                      {d.restaurant ? (
                        <Link href={`/restaurants/${d.restaurant.slug}`} className="text-[13px] text-text-secondary hover:underline">{d.restaurant.name}</Link>
                      ) : null}
                      <p className="text-[13px] text-text-muted line-clamp-2">{d.description}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge>{d.collection ?? DEFAULT_COLLECTION}</Badge>
                        <span className="text-sm font-semibold">{formatMoney(d.priceCents)}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-auto pt-2 flex-wrap">
                        <Button size="sm" loading={busyDish === d._id} disabled={d.isSoldOut || !d.restaurant} onClick={() => void addDishToCart(d)}>
                          {d.isSoldOut ? "Sold out" : "Add to cart"}
                        </Button>
                        <button type="button" onClick={() => void unfavoriteDish(d)} aria-label={`Remove ${d.name} from favorites`} className="w-9 h-9 rounded-full bg-accent-soft text-accent flex items-center justify-center hover:opacity-80 active:scale-90 transition-all">
                          <HeartIcon size={17} filled />
                        </button>
                        {collectionNames.length > 1 ? (
                          <select aria-label={`Move ${d.name} to collection`} value="" onChange={(e) => { if (e.target.value) void moveDish(d, e.target.value); }} className="h-9 px-2.5 rounded-full border border-border-subtle bg-bg-raised text-[13px] font-semibold cursor-pointer">
                            <option value="">Move to…</option>
                            {collectionNames.filter((n) => n !== (d.collection ?? DEFAULT_COLLECTION)).map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        ) : null}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {visibleRestaurants.length > 0 ? (
            <section className="mt-8" aria-label="Favorite restaurants">
              <h2 className="text-[19px] font-bold tracking-tight">Restaurants</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8 mt-5">
                {visibleRestaurants.map((r) => (
                  <div key={`${r._id}-${r.collection ?? DEFAULT_COLLECTION}`}>
                    <RestaurantCard r={r} onFavoriteChange={(id, fav) => { if (!fav) void loadAll(); }} />
                    <div className="flex items-center gap-2 mt-2 px-0.5 flex-wrap">
                      <Badge>{r.collection ?? DEFAULT_COLLECTION}</Badge>
                      {collectionNames.length > 1 ? (
                        <select aria-label={`Move ${r.name} to collection`} value="" onChange={(e) => { if (e.target.value) void moveRestaurant(r, e.target.value); }} className="h-8 px-2.5 rounded-full border border-border-subtle bg-bg-raised text-[12px] font-semibold cursor-pointer">
                          <option value="">Move to…</option>
                          {collectionNames.filter((n) => n !== (r.collection ?? DEFAULT_COLLECTION)).map((n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {visibleRestaurants.length === 0 && visibleDishes.length === 0 ? (
            <p className="text-sm text-text-secondary mt-8 border border-border-subtle rounded-2xl p-6 text-center">Nothing in “{active}” yet — move a favorite here or save something new.</p>
          ) : null}
        </>
      )}

      <Modal open={renaming !== null} onClose={() => setRenaming(null)} title="Rename collection">
        <form className="px-5 py-5 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void submitRename(); }}>
          <Field label="Collection name" htmlFor="rename-collection">
            <Input id="rename-collection" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} maxLength={40} required />
          </Field>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="secondary" onClick={() => setRenaming(null)}>Cancel</Button>
            <Button type="submit">Rename</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
