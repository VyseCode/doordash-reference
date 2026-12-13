import { GroupOrder } from "@/models/GroupOrder";
import { Restaurant } from "@/models/Restaurant";
import { Cart } from "@/models/Cart";
import { User } from "@/models/User";
import { connectDB } from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { serialize } from "./serialize";

function makeCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export async function createGroup(userId: string, userName: string, restaurantId: string) {
  await connectDB();
  const restaurant = await Restaurant.findById(restaurantId).lean();
  if (!restaurant) throw notFound("Restaurant not found");
  let code = makeCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const exists = await GroupOrder.findOne({ code }).select("_id").lean();
    if (!exists) break;
    code = makeCode();
  }
  const group = await GroupOrder.create({
    code,
    hostId: userId,
    hostName: userName,
    restaurantId: restaurant._id,
    restaurantName: restaurant.name,
    members: [{ userId, name: userName, joinedAt: new Date() }],
  });
  await Cart.updateOne(
    { userId },
    { $set: { restaurantId: restaurant._id, restaurantName: restaurant.name, groupId: group._id, lines: [] } },
    { upsert: true },
  );
  return serialize(group.toObject() as unknown as Record<string, unknown>);
}

export async function joinGroup(userId: string, userName: string, codeRaw: string) {
  await connectDB();
  const code = codeRaw.trim().toUpperCase();
  const group = await GroupOrder.findOne({ code });
  if (!group) throw notFound("Group not found");
  if (group.status !== "open") throw conflict("This group order is closed");
  const already = group.members.some((m) => String(m.userId) === userId);
  if (!already) {
    group.members.push({ userId: userId as never, name: userName, joinedAt: new Date() });
    await group.save();
  }
  await Cart.updateOne(
    { userId },
    { $set: { restaurantId: group.restaurantId, restaurantName: group.restaurantName, groupId: group._id } },
    { upsert: true },
  );
  return serialize(group.toObject() as unknown as Record<string, unknown>);
}

export async function getGroup(codeRaw: string) {
  await connectDB();
  const group = await GroupOrder.findOne({ code: codeRaw.trim().toUpperCase() }).lean();
  if (!group) throw notFound("Group not found");
  // Batched: member names from group doc; cart lines per member via one $in query.
  const memberIds = group.members.map((m) => String(m.userId));
  const carts = memberIds.length ? await Cart.find({ userId: { $in: memberIds } }).select("userId lines").lean() : [];
  const cartMap = new Map(carts.map((c) => [String(c.userId), c.lines]));
  const members = group.members.map((m) => ({
    userId: String(m.userId),
    name: m.name,
    joinedAt: m.joinedAt,
    lines: cartMap.get(String(m.userId)) ?? [],
  }));
  return { ...serialize(group as unknown as Record<string, unknown>), members };
}

export async function closeGroup(userId: string, codeRaw: string) {
  await connectDB();
  const group = await GroupOrder.findOne({ code: codeRaw.trim().toUpperCase() });
  if (!group) throw notFound("Group not found");
  if (String(group.hostId) !== userId) throw badRequest("Only the host can close this group");
  group.status = "cancelled";
  await group.save();
  return serialize(group.toObject() as unknown as Record<string, unknown>);
}

export async function userDisplayName(userId: string): Promise<string> {
  const u = await User.findById(userId).select("name").lean();
  return u?.name ?? "Guest";
}
