"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiGet, formatMoney } from "@/lib/api-client";
import { RestaurantCard, type RestaurantSummary } from "@/components/RestaurantCard";
import { EmptyState, ErrorState, Badge } from "@/components/ui";
import { SearchIcon, StarIcon, PlusIcon } from "@/components/icons";

interface DishResult {
  _id: string;
  name: string;
  description: string;
  priceCents: number;
  gradient: string;
  isSoldOut: boolean;
  restaurant: { _id: string; name: string; slug: string; cuisine: string } | null;
}
interface SearchResponse {
  query: string;
  restaurants: RestaurantSummary[];
  dishes: DishResult[];
}

function SearchInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const q = searchParams.get("q") ?? "";
  const [input, setInput] = useState(q);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) setInput(q); }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  useEffect(() => {
    if (q.trim().length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiGet<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`);
        if (!cancelled) setData(res);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Search failed");
      } finally { if (!cancelled) setLoading(false); }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/search?q=${encodeURIComponent(input.trim())}`);
  }

  const hasResults = data && (data.restaurants.length > 0 || data.dishes.length > 0);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-[26px] font-black tracking-tight">Search Dashbite</h1>
      <form onSubmit={submit} className="mt-4 max-w-xl" role="search">
        <div className="relative">
          <SearchIcon size={19} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Try “pizza”, “sushi”, “tacos”…" aria-label="Search" className="w-full h-12 pl-11 pr-4 rounded-full bg-bg-panel text-[15px] placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-text-primary/70 focus:bg-bg-raised transition-all" />
        </div>
      </form>

      {q.trim().length < 2 ? (
        <EmptyState icon={<SearchIcon size={28} />} title="Search restaurants and dishes" body="Type at least 2 characters. Try a cuisine like “thai”, a dish like “ramen”, or a restaurant name." />
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-48 w-full !rounded-xl" />)}
        </div>
      ) : error ? (
        <ErrorState message={error} />
      ) : !hasResults ? (
        <EmptyState icon={<SearchIcon size={28} />} title={`No results for “${q}”`} body="Check your spelling or try a broader term like “pizza” or “burgers”." action={<Link href="/" className="inline-flex h-11 px-5 items-center rounded-full bg-text-primary text-white font-semibold text-sm hover:opacity-85">Browse all restaurants</Link>} />
      ) : (
        <div className="mt-8 space-y-10">
          {data!.restaurants.length > 0 ? (
            <section aria-label="Restaurants">
              <h2 className="text-[20px] font-bold mb-4">Restaurants</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8">
                {data!.restaurants.map((r) => <RestaurantCard key={r._id} r={r} />)}
              </div>
            </section>
          ) : null}
          {data!.dishes.length > 0 ? (
            <section aria-label="Dishes">
              <h2 className="text-[20px] font-bold mb-4">Dishes</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data!.dishes.map((d) => (
                  <Link key={d._id} href={d.restaurant ? `/restaurants/${d.restaurant.slug}` : "/"} className="flex gap-3.5 border border-border-subtle rounded-xl p-3.5 hover:bg-bg-hover transition-colors items-center">
                    <span className="w-16 h-16 rounded-lg shrink-0 flex items-center justify-center text-white font-black text-[11px] text-center px-1 leading-tight" style={{ background: d.gradient }} aria-hidden="true">{d.name}</span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm">{d.name}</span>
                        {d.isSoldOut ? <Badge tone="danger">Sold out</Badge> : null}
                      </span>
                      <span className="block text-[13px] text-text-secondary truncate mt-0.5">{d.description}</span>
                      <span className="block text-[12px] text-text-muted mt-0.5">
                        {d.restaurant ? `${d.restaurant.name} · ` : ""}{formatMoney(d.priceCents)}
                      </span>
                    </span>
                    <span className="text-text-muted shrink-0"><PlusIcon size={18} /></span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
          <p className="flex items-center gap-1.5 text-[13px] text-text-muted"><StarIcon size={13} filled /> Results ranked by rating and popularity.</p>
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8"><div className="skeleton h-12 w-full max-w-xl !rounded-full" /></div>}>
      <SearchInner />
    </Suspense>
  );
}
