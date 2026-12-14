import { Favorite, DEFAULT_COLLECTION } from "@/models/Favorite";
import { FavoriteCollection } from "@/models/FavoriteCollection";
import { Restaurant, isOpenNow, type RestaurantDoc } from "@/models/Restaurant";
import { MenuItem } from "@/models/MenuItem";
import { connectDB } from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { serialize } from "./serialize";

export interface FavoriteTarget {
  restaurantId?: string;
  menuItemId?: string;
  collection?: string;
}

export function normalizeCollection(name?: string | null): string {
  const c = (name ?? "").trim().replace(/\s+/g, " ");
  return c.length > 0 ? c.slice(0, 40) : DEFAULT_COLLECTION;
}

/** Group favorite docs by collection, preserving first-seen order (default collection first). */
export function groupByCollection<T extends { collection?: string | null }>(docs: T[]): { collection: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const d of docs) {
    const key = normalizeCollection(d.collection);
    const arr = map.get(key) ?? [];
    arr.push(d);
    map.set(key, arr);
  }
  const names = [...map.keys()].sort((a, b) => {
    if (a === DEFAULT_COLLECTION) return -1;
    if (b === DEFAULT_COLLECTION) return 1;
    return a.localeCompare(b);
  });
  return names.map((collection) => ({ collection, items: map.get(collection) ?? [] }));
}

function targetFilter(userId: string, target: FavoriteTarget): Record<string, unknown> {
  const collection = normalizeCollection(target.collection);
  if (target.menuItemId) return { userId, menuItemId: target.menuItemId, collection };
  return { userId, restaurantId: target.restaurantId, collection };
}

export async function toggleFavorite(userId: string, target: FavoriteTarget) {
  await connectDB();
  const collection = normalizeCollection(target.collection);
  if (target.menuItemId) {
    const item = await MenuItem.findById(target.menuItemId).select("_id restaurantId").lean();
    if (!item) throw notFound("Menu item not found");
    const existing = await Favorite.findOne({ userId, menuItemId: target.menuItemId, collection }).lean();
    if (existing) {
      await Favorite.deleteOne({ _id: existing._id });
      return { menuItemId: target.menuItemId, restaurantId: String(item.restaurantId), collection, isFavorite: false };
    }
    await Favorite.create({ userId, menuItemId: target.menuItemId, restaurantId: null, collection });
    return { menuItemId: target.menuItemId, restaurantId: String(item.restaurantId), collection, isFavorite: true };
  }
  if (!target.restaurantId) throw badRequest("Provide restaurantId or menuItemId");
  const r = await Restaurant.findById(target.restaurantId).select("_id").lean();
  if (!r) throw notFound("Restaurant not found");
  const existing = await Favorite.findOne({ userId, restaurantId: target.restaurantId, collection }).lean();
  if (existing) {
    await Favorite.deleteOne({ _id: existing._id });
    return { restaurantId: target.restaurantId, collection, isFavorite: false };
  }
  await Favorite.create({ userId, restaurantId: target.restaurantId, menuItemId: null, collection });
  return { restaurantId: target.restaurantId, collection, isFavorite: true };
}

export async function listFavorites(userId: string) {
  await connectDB();
  const favs = await Favorite.find({ userId }).sort({ createdAt: -1 }).lean();
  if (favs.length === 0) return [];
  const restIds = [...new Set(favs.filter((f) => f.restaurantId).map((f) => String(f.restaurantId)))];
  const rests = restIds.length ? await Restaurant.find({ _id: { $in: restIds } }).lean() : [];
  const map = new Map(rests.map((r) => [String(r._id), r]));
  return favs
    .filter((f) => f.restaurantId && map.has(String(f.restaurantId)))
    .map((f) => {
      const r = map.get(String(f.restaurantId))!;
      return {
        ...serialize(r as unknown as Record<string, unknown>),
        isOpen: isOpenNow(r as unknown as RestaurantDoc),
        isFavorite: true,
        collection: normalizeCollection(f.collection),
      };
    });
}

export async function listFavoriteItems(userId: string) {
  await connectDB();
  const favs = await Favorite.find({ userId, menuItemId: { $ne: null } }).sort({ createdAt: -1 }).lean();
  if (favs.length === 0) return [];
  const itemIds = favs.map((f) => String(f.menuItemId));
  const items = await MenuItem.find({ _id: { $in: itemIds } }).lean();
  const itemMap = new Map(items.map((i) => [String(i._id), i]));
  const restIds = [...new Set(items.map((i) => String(i.restaurantId)))];
  const rests = restIds.length ? await Restaurant.find({ _id: { $in: restIds } }).select("name slug cuisine gradient").lean() : [];
  const restMap = new Map(rests.map((r) => [String(r._id), r]));
  return favs
    .filter((f) => itemMap.has(String(f.menuItemId)))
    .map((f) => {
      const item = itemMap.get(String(f.menuItemId))!;
      const rest = restMap.get(String(item.restaurantId));
      return {
        ...serialize(item as unknown as Record<string, unknown>),
        collection: normalizeCollection(f.collection),
        isFavorite: true,
        restaurant: rest
          ? { _id: String(rest._id), name: rest.name, slug: rest.slug, cuisine: rest.cuisine, gradient: rest.gradient }
          : null,
      };
    });
}

export async function listFavoriteCollections(userId: string) {
  await connectDB();
  const [favs, named] = await Promise.all([
    Favorite.find({ userId }).select("collection restaurantId menuItemId").lean(),
    FavoriteCollection.find({ userId }).select("name").lean(),
  ]);
  const grouped = groupByCollection(favs);
  const byName = new Map(grouped.map((g) => [g.collection, g]));
  const names = new Set<string>([...byName.keys(), ...named.map((n) => normalizeCollection(n.name))]);
  return [...names]
    .sort((a, b) => (a === DEFAULT_COLLECTION ? -1 : b === DEFAULT_COLLECTION ? 1 : a.localeCompare(b)))
    .map((collection) => {
      const g = byName.get(collection);
      return {
        collection,
        restaurantCount: g ? g.items.filter((i) => i.restaurantId).length : 0,
        itemCount: g ? g.items.filter((i) => i.menuItemId).length : 0,
      };
    });
}

export async function createCollection(userId: string, name: string) {
  await connectDB();
  const collection = normalizeCollection(name);
  if (collection === DEFAULT_COLLECTION) throw badRequest(`"${DEFAULT_COLLECTION}" is the built-in collection`);
  const existing = await FavoriteCollection.findOne({ userId, name: collection }).select("_id").lean();
  if (existing) throw conflict(`Collection "${collection}" already exists`);
  const inUse = await Favorite.findOne({ userId, collection }).select("_id").lean();
  if (inUse) throw conflict(`Collection "${collection}" already exists`);
  await FavoriteCollection.create({ userId, name: collection });
  return { collection, restaurantCount: 0, itemCount: 0 };
}

export async function renameCollection(userId: string, from: string, to: string) {
  await connectDB();
  const source = normalizeCollection(from);
  const dest = normalizeCollection(to);
  if (source === DEFAULT_COLLECTION) throw badRequest(`The "${DEFAULT_COLLECTION}" collection cannot be renamed`);
  if (dest === source) return { from: source, to: dest, updated: 0 };
  const clash = await FavoriteCollection.findOne({ userId, name: dest }).select("_id").lean();
  if (clash) throw conflict(`Collection "${dest}" already exists`);
  const clashFav = await Favorite.findOne({ userId, collection: dest }).select("_id").lean();
  if (clashFav) throw conflict(`Collection "${dest}" already exists`);
  await FavoriteCollection.updateOne({ userId, name: source }, { $set: { name: dest } }, { upsert: true });
  const res = await Favorite.updateMany({ userId, collection: source }, { $set: { collection: dest } });
  return { from: source, to: dest, updated: res.modifiedCount };
}

/** Documented rule: deleting a collection moves its favorites back to "Favorites" — nothing is lost. */
export async function deleteCollection(userId: string, name: string) {
  await connectDB();
  const collection = normalizeCollection(name);
  if (collection === DEFAULT_COLLECTION) throw badRequest(`The "${DEFAULT_COLLECTION}" collection cannot be deleted`);
  await FavoriteCollection.deleteOne({ userId, name: collection });
  const res = await Favorite.updateMany({ userId, collection }, { $set: { collection: DEFAULT_COLLECTION } });
  return { collection, movedTo: DEFAULT_COLLECTION, moved: res.modifiedCount };
}

export async function moveFavorite(userId: string, target: FavoriteTarget & { toCollection: string }) {
  await connectDB();
  const from = targetFilter(userId, target);
  const existing = await Favorite.findOne(from).lean();
  if (!existing) throw notFound("Favorite not found");
  const dest = normalizeCollection(target.toCollection);
  if (dest === normalizeCollection(existing.collection)) {
    return { moved: true, collection: dest };
  }
  const clashFilter = target.menuItemId
    ? { userId, menuItemId: target.menuItemId, collection: dest }
    : { userId, restaurantId: target.restaurantId, collection: dest };
  const clash = await Favorite.findOne(clashFilter).select("_id").lean();
  if (clash) throw conflict(`Already in "${dest}"`);
  await Favorite.updateOne({ _id: existing._id }, { $set: { collection: dest } });
  return { moved: true, collection: dest };
}
