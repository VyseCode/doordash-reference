import { Restaurant } from "@/models/Restaurant";
import { MenuItem } from "@/models/MenuItem";
import { Order } from "@/models/Order";
import { connectDB } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { advanceOrders, transitionOrder } from "./order-service";
import { serialize, serializeList } from "./serialize";

export async function ownedRestaurant(partnerId: string) {
  await connectDB();
  const r = await Restaurant.findOne({ ownerId: partnerId }).lean();
  if (!r) throw notFound("No restaurant assigned to this partner account");
  return r;
}

export async function partnerOrders(partnerId: string) {
  await connectDB();
  await advanceOrders();
  const r = await ownedRestaurant(partnerId);
  const docs = await Order.find({ restaurantId: r._id }).sort({ createdAt: -1 }).limit(50).lean();
  return { restaurant: serialize(r as unknown as Record<string, unknown>), orders: serializeList(docs as unknown as Record<string, unknown>[]) };
}

export async function partnerSetStatus(partnerId: string, orderId: string, status: "preparing" | "ready" | "cancelled") {
  await connectDB();
  const r = await ownedRestaurant(partnerId);
  const order = await Order.findOne({ _id: orderId, restaurantId: r._id });
  if (!order) throw notFound("Order not found");
  if (status === "cancelled") {
    if (!["confirmed", "preparing", "scheduled"].includes(order.status)) throw badRequest("Order can no longer be cancelled");
    return transitionOrder(orderId, "cancelled", "partner");
  }
  if (status === "preparing" && order.status !== "confirmed") throw badRequest(`Cannot move ${order.status} to preparing`);
  if (status === "ready" && order.status !== "preparing") throw badRequest(`Cannot move ${order.status} to ready`);
  return transitionOrder(orderId, status, "partner");
}

export async function partnerMenu(partnerId: string) {
  await connectDB();
  const r = await ownedRestaurant(partnerId);
  const items = await MenuItem.find({ restaurantId: r._id }).sort({ category: 1, sortOrder: 1, _id: 1 }).limit(300).lean();
  return { restaurant: serialize(r as unknown as Record<string, unknown>), items: serializeList(items as unknown as Record<string, unknown>[]) };
}

export async function partnerCreateItem(partnerId: string, input: Record<string, unknown>) {
  await connectDB();
  const r = await ownedRestaurant(partnerId);
  const doc = await MenuItem.create({ ...input, restaurantId: r._id });
  return serialize(doc.toObject() as unknown as Record<string, unknown>);
}

export async function partnerPatchItem(partnerId: string, itemId: string, patch: Record<string, unknown>) {
  await connectDB();
  const r = await ownedRestaurant(partnerId);
  const doc = await MenuItem.findOneAndUpdate({ _id: itemId, restaurantId: r._id }, { $set: patch }, { new: true }).lean();
  if (!doc) throw notFound("Menu item not found");
  return serialize(doc as unknown as Record<string, unknown>);
}

export async function partnerDeleteItem(partnerId: string, itemId: string) {
  await connectDB();
  const r = await ownedRestaurant(partnerId);
  const res = await MenuItem.deleteOne({ _id: itemId, restaurantId: r._id });
  if (res.deletedCount === 0) throw notFound("Menu item not found");
  return { deleted: true };
}

export async function partnerStats(partnerId: string) {
  await connectDB();
  const r = await ownedRestaurant(partnerId);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [todayCount, totalRevenue, activeCount] = await Promise.all([
    Order.countDocuments({ restaurantId: r._id, createdAt: { $gte: startOfDay } }),
    Order.aggregate([
      { $match: { restaurantId: r._id, status: { $nin: ["cancelled"] } } },
      { $group: { _id: null, total: { $sum: "$totalCents" } } },
    ]),
    Order.countDocuments({ restaurantId: r._id, status: { $in: ["confirmed", "preparing", "ready", "picked_up", "on_the_way"] } }),
  ]);
  const [pickupToday, deliveryToday] = await Promise.all([
    Order.countDocuments({ restaurantId: r._id, createdAt: { $gte: startOfDay }, fulfillment: "pickup" }),
    Order.countDocuments({ restaurantId: r._id, createdAt: { $gte: startOfDay }, fulfillment: { $ne: "pickup" } }),
  ]);
  return {
    restaurant: serialize(r as unknown as Record<string, unknown>),
    ordersToday: todayCount,
    activeOrders: activeCount,
    revenueCents: totalRevenue[0]?.total ?? 0,
    pickupOrdersToday: pickupToday,
    deliveryOrdersToday: deliveryToday,
  };
}
