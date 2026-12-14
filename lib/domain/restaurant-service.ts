import { Restaurant, isOpenNow, type RestaurantDoc } from "@/models/Restaurant";
import { MenuItem } from "@/models/MenuItem";
import { Favorite } from "@/models/Favorite";
import { connectDB } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { escapeRegex, sanitizeQuery } from "@/lib/search";
import { clampLimit, clampPage } from "@/lib/pagination";
import { serialize, serializeList } from "./serialize";

export interface RestaurantFilters {
  cuisine?: string;
  category?: string;
  q?: string;
  openNow?: boolean;
  offersOnly?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
  userId?: string | null;
}

function sortSpec(sort?: string): Record<string, 1 | -1> {
  switch (sort) {
    case "rating":
      return { rating: -1, ratingCount: -1, _id: -1 };
    case "fee":
      return { deliveryFeeCents: 1, rating: -1, _id: -1 };
    case "time":
      return { etaMinMinutes: 1, rating: -1, _id: -1 };
    case "distance":
      return { distanceMiles: 1, rating: -1, _id: -1 };
    default:
      return { rating: -1, _id: -1 };
  }
}

export async function listRestaurants(filters: RestaurantFilters) {
  await connectDB();
  const query: Record<string, unknown> = { isActive: true };
  if (filters.cuisine) query.cuisine = filters.cuisine.toLowerCase();
  if (filters.category) query.categories = filters.category;
  if (filters.offersOnly) query.promoPctOff = { $gt: 0 };
  const q = sanitizeQuery(filters.q);
  if (q.length >= 2) {
    const rx = new RegExp(escapeRegex(q), "i");
    query.$or = [{ name: rx }, { cuisine: rx }, { description: rx }];
  }
  const limit = clampLimit(filters.limit ? String(filters.limit) : null, 24, 60);
  const page = clampPage(filters.page ? String(filters.page) : null);
  const docs = await Restaurant.find(query).sort(sortSpec(filters.sort)).skip((page - 1) * limit).limit(limit + 1).lean();
  const hasMore = docs.length > limit;
  const pageDocs = (hasMore ? docs.slice(0, limit) : docs) as unknown as RestaurantDoc[];
  let filtered = pageDocs;
  if (filters.openNow) filtered = pageDocs.filter((r) => isOpenNow(r));
  const total = await Restaurant.countDocuments(query);
  const favSet = await favoriteSet(filters.userId, pageDocs.map((r) => String(r._id)));
  const data = serializeList(pageDocs as unknown as Record<string, unknown>[]).map((r, i) => ({
    ...r,
    isOpen: isOpenNow(pageDocs[i]),
    isFavorite: favSet.has(String(pageDocs[i]._id)),
  }));
  void filtered;
  return { data, meta: { page, limit, total, hasMore } };
}

export async function favoriteSet(userId: string | null | undefined, restaurantIds: string[]): Promise<Set<string>> {
  if (!userId || restaurantIds.length === 0) return new Set();
  const favs = await Favorite.find({ userId, restaurantId: { $in: restaurantIds } }).select("restaurantId").lean();
  return new Set(favs.map((f) => String(f.restaurantId)));
}

export async function favoriteItemSet(userId: string | null | undefined, menuItemIds: string[]): Promise<Set<string>> {
  if (!userId || menuItemIds.length === 0) return new Set();
  const favs = await Favorite.find({ userId, menuItemId: { $in: menuItemIds } }).select("menuItemId").lean();
  return new Set(favs.map((f) => String(f.menuItemId)));
}

export async function getRestaurantBySlug(slug: string, userId?: string | null) {
  await connectDB();
  const r = await Restaurant.findOne({ slug: slug.toLowerCase(), isActive: true }).lean();
  if (!r) throw notFound("Restaurant not found");
  const items = await MenuItem.find({ restaurantId: r._id }).sort({ category: 1, sortOrder: 1, _id: 1 }).limit(300).lean();
  const favs = await favoriteSet(userId, [String(r._id)]);
  const itemFavs = await favoriteItemSet(userId, items.map((i) => String(i._id)));
  const categories: string[] = [];
  for (const it of items) if (!categories.includes(it.category)) categories.push(it.category);
  return {
    restaurant: { ...serialize(r as unknown as Record<string, unknown>), isOpen: isOpenNow(r as unknown as RestaurantDoc), isFavorite: favs.has(String(r._id)) },
    categories,
    items: (items as unknown as Record<string, unknown>[]).map((it) => ({
      ...serialize(it),
      isFavorite: itemFavs.has(String(it._id)),
    })),
  };
}

export async function searchAll(rawQ: string, userId?: string | null) {
  await connectDB();
  const q = sanitizeQuery(rawQ);
  if (q.length < 2) return { restaurants: [], dishes: [], query: q };
  const rx = new RegExp(escapeRegex(q), "i");
  const [restaurants, dishes] = await Promise.all([
    Restaurant.find({ isActive: true, $or: [{ name: rx }, { cuisine: rx }, { description: rx }] }).sort({ rating: -1 }).limit(20).lean(),
    MenuItem.find({ name: rx }).sort({ isPopular: -1, _id: 1 }).limit(30).lean(),
  ]);
  const favs = await favoriteSet(userId, restaurants.map((r) => String(r._id)));
  const dishFavs = await favoriteItemSet(userId, dishes.map((d) => String(d._id)));
  const restIds = [...new Set(dishes.map((d) => String(d.restaurantId)))];
  const restDocs = restIds.length ? await Restaurant.find({ _id: { $in: restIds } }).select("name slug cuisine gradient").lean() : [];
  const restMap = new Map(restDocs.map((r) => [String(r._id), r]));
  return {
    query: q,
    restaurants: (restaurants as unknown as RestaurantDoc[]).map((r) => ({
      ...serialize(r as unknown as Record<string, unknown>),
      isOpen: isOpenNow(r),
      isFavorite: favs.has(String(r._id)),
    })),
    dishes: (dishes as unknown as Record<string, unknown>[]).map((d) => ({
      ...serialize(d),
      isFavorite: dishFavs.has(String(d._id)),
      restaurant: restMap.get(String(d.restaurantId)) ?? null,
    })),
  };
}
