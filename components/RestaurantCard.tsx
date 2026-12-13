"use client";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/lib/app-context";
import { apiPost, formatMoney } from "@/lib/api-client";
import { HeartIcon, StarIcon, TagIcon, ClockIcon } from "@/components/icons";
import { Badge } from "@/components/ui";

export interface RestaurantSummary {
  _id: string;
  slug: string;
  name: string;
  cuisine: string;
  categories: string[];
  rating: number;
  ratingCount: number;
  deliveryFeeCents: number;
  etaMinMinutes: number;
  etaMaxMinutes: number;
  distanceMiles: number;
  gradient: string;
  promoText: string;
  promoPctOff: number;
  isOpen: boolean;
  isFavorite: boolean;
  minOrderCents: number;
}

export function RestaurantCard({ r, onFavoriteChange }: { r: RestaurantSummary; onFavoriteChange?: (id: string, fav: boolean) => void }) {
  const { user, toast } = useApp();
  const [fav, setFav] = useState(r.isFavorite);
  const [popping, setPopping] = useState(false);

  async function toggleFav(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { toast("Log in to save favorites", "info"); return; }
    const next = !fav;
    setFav(next);
    setPopping(true);
    setTimeout(() => setPopping(false), 240);
    try {
      const res = await apiPost<{ restaurantId: string; isFavorite: boolean }>("/api/favorites", { restaurantId: r._id });
      setFav(res.isFavorite);
      onFavoriteChange?.(r._id, res.isFavorite);
    } catch {
      setFav(!next);
      toast("Could not update favorite", "error");
    }
  }

  return (
    <Link href={`/restaurants/${r.slug}`} className="group flex flex-col gap-2.5 min-w-0" aria-label={`${r.name}, ${r.cuisine}`}>
      <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-bg-panel">
        <div className="absolute inset-0 transition-transform duration-300 group-hover:scale-[1.03]" style={{ background: r.gradient }} aria-hidden="true" />
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span className="text-white/90 font-black text-2xl tracking-tight drop-shadow-sm px-4 text-center leading-tight">{r.name}</span>
        </div>
        {r.promoPctOff > 0 && r.promoText ? (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-accent text-white text-[11px] font-bold px-2 py-1 rounded-md shadow">
            <TagIcon size={12} /> {r.promoText}
          </span>
        ) : null}
        {!r.isOpen ? (
          <span className="absolute bottom-2.5 left-2.5 bg-black/70 text-white text-[11px] font-bold px-2 py-1 rounded-md">Closed · opens later</span>
        ) : null}
        <button
          type="button"
          onClick={toggleFav}
          aria-label={fav ? `Remove ${r.name} from favorites` : `Save ${r.name} to favorites`}
          aria-pressed={fav}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center shadow transition-all active:scale-90 ${fav ? "bg-white text-accent" : "bg-white/90 text-text-primary hover:bg-white"} ${popping ? "anim-pop" : ""}`}
        >
          <HeartIcon size={18} filled={fav} />
        </button>
      </div>
      <div className="min-w-0 px-0.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-[16px] leading-snug truncate">{r.name}</h3>
          <span className="inline-flex items-center gap-1 shrink-0 mt-0.5">
            <StarIcon size={14} filled />
            <span className="text-[13px] font-semibold">{r.rating.toFixed(1)}</span>
            <span className="text-[12px] text-text-muted">({r.ratingCount})</span>
          </span>
        </div>
        <p className="text-[13px] text-text-secondary flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span>{r.deliveryFeeCents === 0 ? "$0 delivery fee" : `${formatMoney(r.deliveryFeeCents)} delivery fee`}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1"><ClockIcon size={13} /> {r.etaMinMinutes}–{r.etaMaxMinutes} min</span>
          <span aria-hidden="true">·</span>
          <span>{r.distanceMiles.toFixed(1)} mi</span>
        </p>
        <p className="text-[13px] text-text-muted capitalize truncate">{r.cuisine}{r.minOrderCents > 0 ? ` · ${formatMoney(r.minOrderCents)} min` : ""}</p>
        {r.promoPctOff > 0 ? <div className="mt-1.5"><Badge tone="accent">{r.promoPctOff}% off · limited time</Badge></div> : null}
      </div>
    </Link>
  );
}
