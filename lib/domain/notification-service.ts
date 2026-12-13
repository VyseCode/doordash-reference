import { Notification } from "@/models/Notification";
import { connectDB } from "@/lib/db";
import { serializeList } from "./serialize";

export async function listNotifications(userId: string, limit = 30) {
  await connectDB();
  const docs = await Notification.find({ userId }).sort({ createdAt: -1, _id: -1 }).limit(Math.min(Math.max(limit, 1), 100)).lean();
  const unread = await Notification.countDocuments({ userId, isRead: false });
  return { notifications: serializeList(docs as unknown as Record<string, unknown>[]), unreadCount: unread };
}

export async function markAllRead(userId: string) {
  await connectDB();
  await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
  return { ok: true };
}

export async function markOneRead(userId: string, id: string) {
  await connectDB();
  await Notification.updateOne({ _id: id, userId }, { $set: { isRead: true } });
  return { ok: true };
}
