"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiGet } from "@/lib/api-client";
import { RestaurantCard, type RestaurantSummary } from "@/components/RestaurantCard";
import { RestaurantCardSkeleton, EmptyState, ErrorState, Badge } from "@/components/ui";
import { SearchIcon, TagIcon, ClockIcon, SparkleIcon } from "@/components/icons";

const CATEGORIES = [
  { id: "all", label: "All", gradient: "linear-gradient(135deg,#f59e0b,#ef4444)" },
  { id: "pizza", label: "Pizza", gradient: "linear-gradient(135deg,#f97316,#dc2626)" },
  { id: "burgers", label: "Burgers", gradient: "linear-gradient(135deg,#b45309,#92400e)" },
  { id: "sushi", label: "Sushi", gradient: "linear-gradient(135deg,#0ea5e9,#6366f1)" },
  { id: "mexican", label: "Mexican", gradient: "linear-gradient(135deg,#16a34a,#65a30d)" },
  { id: "chinese", label: "Chinese", gradient: "linear-gradient(135deg,#dc2626,#991b1b)" },
  { id: "indian", label: "Indian", gradient: "linear-gradient(135deg,#ea580c,#c2410c)" },
  { id: "healthy", label: "Healthy", gradient: "linear-gradient(135deg,#22c55e,#14b8a6)" },
  { id: "desserts", label: "Desserts", gradient: "linear-gradient(135deg,#ec4899,#a855f7)" },
  { id: "coffee", label: "Coffee", gradient: "linear-gradient(135deg,#92400e,#451a03)" },
  { id: "sandwiches", label: "Sandwiches", gradient: "linear-gradient(135deg,#eab308,#ca8a04)" },
  { id: "italian", label: "Italian", gradient: "linear-gradient(135deg,#15803d,#b91c1c)" },
  { id: "korean", label: "Korean", gradient: "linear-gradient(135deg,#7c3aed,#db2777)" },
  { id: "thai", label: "Thai", gradient: "linear-gradient(135deg,#f43f5e,#fb923c)" },
  { id: "mediterranean", label: "Mediterranean", gradient: "linear-gradient(135deg,#0891b2,#2563eb)" },
  { id: "japanese", label: "Japanese", gradient: "linear-gradient(135deg,#334155,#0f172a)" },
  { id: "american", label: "American", gradient: "linear-gradient(135deg,#1d4ed8,#7c3aed)" },
];

const SORTS = [
  { id: "", label: "Recommended" },
  { id: "rating", label: "Top rated" },
  { id: "fee", label: "Lowest fee" },
  { id: "time", label: "Fastest" },
  { id: "distance", label: "Nearest" },
];

function HomeInner() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "all";
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const [offersOnly, setOffersOnly] = useState(false);
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (cat: string, s: string, open: boolean, offers: boolean, pg: number, append: boolean) => {
    if (append) setLoadingMore(true); else setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(pg), limit: "24" });
    if (cat !== "all") params.set("category", cat);
    if (s) params.set("sort", s);
    if (open) params.set("openNow", "1");
    if (offers) params.set("offers", "1");
    try {
      const res = await fetch(`/api/restaurants?${params.toString()}`, { credentials: "same-origin" });
      const body = (await res.json()) as { ok: boolean; data?: RestaurantSummary[]; meta?: { hasMore?: boolean }; error?: { message: string } };
      if (!res.ok || !body.ok) throw new Error(body.error?.message ?? "Failed to load restaurants");
      const data = body.data ?? [];
      setRestaurants((prev) => (append ? [...prev, ...data] : data));
      setHasMore(Boolean(body.meta?.hasMore));
      setPage(pg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load restaurants");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(category, sort, openNow, offersOnly, 1, false); }, 0);
    return () => clearTimeout(t);
  }, [category, sort, openNow, offersOnly, load]);

  const heading = useMemo(() => {
    if (category === "all") return "All restaurants near you";
    const c = CATEGORIES.find((x) => x.id === category);
    return c ? `${c.label} near you` : "Restaurants near you";
  }, [category]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
      <section className="pt-6 pb-2" aria-label="Categories">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Food categories">
          {CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(c.id)}
                className={`flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full border text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.97] ${active ? "bg-text-primary text-white border-text-primary" : "bg-bg-raised border-border-subtle hover:bg-bg-hover"}`}
              >
                <span className="w-7 h-7 rounded-full shrink-0" style={{ background: c.gradient }} aria-hidden="true" />
                {c.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl mt-3 px-5 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between" style={{ background: "linear-gradient(120deg,#191919,#3f1d1d)" }}>
        <div>
          <p className="text-white font-black text-xl sm:text-2xl tracking-tight flex items-center gap-2"><SparkleIcon size={22} className="text-amber-400" /> Dashbite Pass</p>
          <p className="text-white/75 text-sm mt-1 max-w-md">$0 delivery fees on every order, plus exclusive offers. Track exactly how much you save.</p>
        </div>
        <Link href="/account/pass" className="shrink-0 inline-flex items-center justify-center h-11 px-5 rounded-full bg-white text-text-primary font-bold text-sm hover:bg-bg-hover transition-colors active:scale-[0.98]">
          See your savings
        </Link>
      </section>

      <div className="flex flex-wrap items-center gap-2 mt-7 mb-4">
        <h1 className="text-[22px] font-bold tracking-tight mr-auto">{heading}</h1>
        <button onClick={() => setOpenNow((v) => !v)} aria-pressed={openNow} className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold border transition-colors ${openNow ? "bg-text-primary text-white border-text-primary" : "border-border-subtle hover:bg-bg-hover"}`}>
          <ClockIcon size={15} /> Open now
        </button>
        <button onClick={() => setOffersOnly((v) => !v)} aria-pressed={offersOnly} className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold border transition-colors ${offersOnly ? "bg-accent text-white border-accent" : "border-border-subtle hover:bg-bg-hover"}`}>
          <TagIcon size={15} /> Offers
        </button>
        <label className="sr-only" htmlFor="sort-select">Sort restaurants</label>
        <select id="sort-select" value={sort} onChange={(e) => setSort(e.target.value)} className="h-9 px-3 rounded-full border border-border-subtle text-[13px] font-semibold bg-bg-raised hover:bg-bg-hover cursor-pointer">
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load(category, sort, openNow, offersOnly, 1, false)} />
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8 pb-10" aria-busy="true" aria-label="Loading restaurants">
          {Array.from({ length: 9 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}
        </div>
      ) : restaurants.length === 0 ? (
        <EmptyState
          icon={<SearchIcon size={28} />}
          title="No restaurants match"
          body="Try a different category or clear your filters to see everything nearby."
          action={<ButtonReset onReset={() => { setCategory("all"); setOpenNow(false); setOffersOnly(false); setSort(""); }} />}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8 pb-4">
            {restaurants.map((r) => <RestaurantCard key={r._id} r={r} />)}
          </div>
          {hasMore ? (
            <div className="flex justify-center pb-10 pt-2">
              <button onClick={() => void load(category, sort, openNow, offersOnly, page + 1, true)} disabled={loadingMore} className="h-11 px-6 rounded-full border border-border-subtle font-semibold text-sm hover:bg-bg-hover disabled:opacity-50 transition-colors">
                {loadingMore ? "Loading…" : "Show more restaurants"}
              </button>
            </div>
          ) : (
            <p className="text-center text-sm text-text-muted pb-10">You&apos;ve seen all {restaurants.length} restaurants.</p>
          )}
        </>
      )}

      <div className="flex flex-wrap gap-2 pb-4" aria-label="Popular right now">
        <Badge tone="neutral">Free delivery over $15 at select spots</Badge>
        <Badge tone="neutral">Group orders for the office</Badge>
        <Badge tone="neutral">Scheduled orders up to 7 days ahead</Badge>
      </div>
    </div>
  );
}

function ButtonReset({ onReset }: { onReset: () => void }) {
  return (
    <button onClick={onReset} className="h-11 px-5 rounded-full bg-text-primary text-white font-semibold text-sm hover:opacity-85 transition-opacity">
      Clear filters
    </button>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">{Array.from({ length: 6 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}</div>}>
      <HomeInner />
    </Suspense>
  );
}
