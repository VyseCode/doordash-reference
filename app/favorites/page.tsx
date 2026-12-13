"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet } from "@/lib/api-client";
import { RestaurantCard, type RestaurantSummary } from "@/components/RestaurantCard";
import { Button, EmptyState, ErrorState, RestaurantCardSkeleton } from "@/components/ui";
import { HeartIcon } from "@/components/icons";

export default function FavoritesPage() {
  const { user, loading: sessionLoading } = useApp();
  const router = useRouter();
  const [favs, setFavs] = useState<RestaurantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/favorites"); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const list = await apiGet<RestaurantSummary[]>("/api/favorites");
        if (!cancelled) setFavs(list);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load favorites");
      } finally { if (!cancelled) setLoading(false); }
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [user, sessionLoading, router]);

  if (sessionLoading || loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => <RestaurantCardSkeleton key={i} />)}
      </div>
    );
  }
  if (!user) return null;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-[26px] font-black tracking-tight">Favorites</h1>
      <p className="text-sm text-text-secondary mt-1">Your saved restaurants, ready for your next order.</p>
      {favs.length === 0 ? (
        <EmptyState icon={<HeartIcon size={28} />} title="No favorites yet" body="Tap the heart on any restaurant to save it here for quick reordering." action={<Link href="/"><Button>Discover restaurants</Button></Link>} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8 mt-7">
          {favs.map((r) => (
            <RestaurantCard key={r._id} r={r} onFavoriteChange={(id, fav) => { if (!fav) setFavs((prev) => prev.filter((x) => x._id !== id)); }} />
          ))}
        </div>
      )}
    </div>
  );
}
