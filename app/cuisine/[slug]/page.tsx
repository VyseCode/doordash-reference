"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiGet } from "@/lib/api-client";
import { RestaurantCard, type RestaurantSummary } from "@/components/RestaurantCard";
import { RestaurantCardSkeleton, EmptyState, ErrorState, Button } from "@/components/ui";
import { SearchIcon } from "@/components/icons";

export default function CuisinePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [items, setItems] = useState<RestaurantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/restaurants?category=${encodeURIComponent(slug)}&limit=60`, { credentials: "same-origin" });
        const body = (await res.json()) as { ok: boolean; data?: RestaurantSummary[]; error?: { message: string } };
        if (!res.ok || !body.ok) throw new Error(body.error?.message ?? "Failed to load");
        if (!cancelled) setItems(body.data ?? []);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally { if (!cancelled) setLoading(false); }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [slug]);

  const title = slug.charAt(0).toUpperCase() + slug.slice(1);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-[26px] font-black tracking-tight capitalize">{title} near you</h1>
      <p className="text-sm text-text-secondary mt-1">Browse every {slug} spot delivering to your area.</p>
      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-7" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={<SearchIcon size={28} />} title={`No ${slug} restaurants yet`} body="We're adding new kitchens every week. Browse everything nearby in the meantime." action={<Link href="/"><Button>Browse all restaurants</Button></Link>} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8 mt-7">
          {items.map((r) => <RestaurantCard key={r._id} r={r} />)}
        </div>
      )}
    </div>
  );
}
