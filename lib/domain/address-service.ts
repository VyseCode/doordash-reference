import { Address } from "@/models/Address";
import { connectDB } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { isInZone } from "./types";
import { serialize, serializeList } from "./serialize";

export async function listAddresses(userId: string) {
  await connectDB();
  const docs = await Address.find({ userId }).sort({ isDefault: -1, createdAt: -1 }).lean();
  return serializeList(docs as unknown as Record<string, unknown>[]);
}

export async function createAddress(userId: string, input: Record<string, unknown>) {
  await connectDB();
  const count = await Address.countDocuments({ userId });
  const isDefault = input.isDefault === true || count === 0;
  if (isDefault) await Address.updateMany({ userId }, { $set: { isDefault: false } });
  const doc = await Address.create({ ...input, userId, isDefault });
  return serialize(doc.toObject() as unknown as Record<string, unknown>);
}

export async function patchAddress(userId: string, id: string, patch: Record<string, unknown>) {
  await connectDB();
  const existing = await Address.findOne({ _id: id, userId }).lean();
  if (!existing) throw notFound("Address not found");
  if (patch.isDefault === true) await Address.updateMany({ userId }, { $set: { isDefault: false } });
  const doc = await Address.findOneAndUpdate({ _id: id, userId }, { $set: patch }, { new: true }).lean();
  return serialize(doc as unknown as Record<string, unknown>);
}

export async function deleteAddress(userId: string, id: string) {
  await connectDB();
  const existing = await Address.findOne({ _id: id, userId }).lean();
  if (!existing) throw notFound("Address not found");
  await Address.deleteOne({ _id: id, userId });
  if (existing.isDefault) {
    const next = await Address.findOne({ userId }).sort({ createdAt: -1 }).lean();
    if (next) await Address.updateOne({ _id: next._id }, { $set: { isDefault: true } });
  }
  return { deleted: true };
}

export async function getOwnedAddress(userId: string, id: string) {
  await connectDB();
  const doc = await Address.findOne({ _id: id, userId }).lean();
  if (!doc) throw notFound("Address not found");
  return doc;
}

export function assertDeliverable(zip: string): void {
  if (!isInZone(zip)) throw badRequest(`We don't deliver to ${zip} yet (simulated delivery zones)`);
}
