import { Order } from "@/models/Order";
import { User } from "@/models/User";
import { connectDB } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { advanceOrders } from "./order-service";
import { serializeList } from "./serialize";

export async function dasherOrders(dasherId: string) {
  await connectDB();
  await advanceOrders();
  const docs = await Order.find({ dasherId }).sort({ createdAt: -1 }).limit(50).lean();
  return serializeList(docs as unknown as Record<string, unknown>[]);
}

export async function dasherStats(dasherId: string) {
  await connectDB();
  const u = await User.findById(dasherId).select("name vehicle dasherRating dasherRatingCount deliveriesCompleted earningsCents").lean();
  if (!u) throw notFound("Dasher not found");
  return {
    name: u.name,
    vehicle: u.vehicle,
    rating: u.dasherRating,
    ratingCount: u.dasherRatingCount,
    deliveriesCompleted: u.deliveriesCompleted,
    earningsCents: u.earningsCents,
  };
}
