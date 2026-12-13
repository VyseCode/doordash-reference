import { Favorite } from "@/models/Favorite";
import { Restaurant, isOpenNow, type RestaurantDoc } from "@/models/Restaurant";
import { connectDB } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { serialize } from "./serialize";

export async function toggleFavorite(userId: string, restaurantId: string) {
  await connectDB();
  const r = await Restaurant.findById(restaurantId).select("_id").lean();
  if (!r) throw notFound("Restaurant not found");
  const existing = await Favorite.findOne({ userId, restaurantId }).lean();
  if (existing) {
    await Favorite.deleteOne({ _id: existing._id });
    return { restaurantId, isFavorite: false };
  }
  await Favorite.create({ userId, restaurantId });
  return { restaurantId, isFavorite: true };
}

export async function listFavorites(userId: string) {
  await connectDB();
  const favs = await Favorite.find({ userId }).sort({ createdAt: -1 }).lean();
  if (favs.length === 0) return [];
  const ids = favs.map((f) => f.restaurantId);
  const rests = await Restaurant.find({ _id: { $in: ids } }).lean();
  const map = new Map(rests.map((r) => [String(r._id), r]));
  return ids
    .map((id) => map.get(String(id)))
    .filter(Boolean)
    .map((r) => ({ ...serialize(r as unknown as Record<string, unknown>), isOpen: isOpenNow(r as unknown as RestaurantDoc), isFavorite: true }));
}
