import { User } from "@/models/User";
import { connectDB } from "@/lib/db";
import { hashPassword, verifyPassword, type SessionUser } from "@/lib/auth";
import { badRequest, conflict, unauthorized } from "@/lib/errors";
import { serialize } from "./serialize";

export function publicUser(u: Record<string, unknown>): Record<string, unknown> {
  const s = serialize(u);
  delete s.passwordHash;
  return s;
}

export async function registerUser(input: { email: string; password: string; name: string; role: string }): Promise<SessionUser> {
  await connectDB();
  const existing = await User.findOne({ email: input.email }).select("_id").lean();
  if (existing) throw conflict("Email already registered");
  const passwordHash = await hashPassword(input.password);
  const user = await User.create({ email: input.email, passwordHash, name: input.name, role: input.role as "customer" | "partner" | "dasher" });
  return { id: String(user._id), email: user.email, name: user.name, role: user.role as SessionUser["role"] };
}

export async function loginUser(email: string, password: string): Promise<SessionUser> {
  await connectDB();
  const user = await User.findOne({ email }).select("+passwordHash").lean();
  if (!user) throw unauthorized("Invalid email or password");
  const ok = await verifyPassword(password, user.passwordHash as string);
  if (!ok) throw unauthorized("Invalid email or password");
  return { id: String(user._id), email: user.email as string, name: user.name as string, role: user.role as SessionUser["role"] };
}

export async function getProfile(userId: string): Promise<Record<string, unknown>> {
  await connectDB();
  const user = await User.findById(userId).lean();
  if (!user) throw unauthorized();
  return publicUser(user as unknown as Record<string, unknown>);
}

export async function patchProfile(userId: string, patch: Record<string, unknown>): Promise<Record<string, unknown>> {
  await connectDB();
  const allowed = ["name", "phone", "dietaryPrefs", "allergenAvoid"];
  const update: Record<string, unknown> = {};
  for (const k of allowed) if (k in patch) update[k] = patch[k];
  if (Object.keys(update).length === 0) throw badRequest("No mutable fields provided");
  const user = await User.findByIdAndUpdate(userId, { $set: update }, { new: true }).lean();
  if (!user) throw unauthorized();
  return publicUser(user as unknown as Record<string, unknown>);
}

export async function togglePass(userId: string, active: boolean): Promise<Record<string, unknown>> {
  await connectDB();
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { passActive: active, passSince: active ? new Date() : null } },
    { new: true },
  ).lean();
  if (!user) throw unauthorized();
  return publicUser(user as unknown as Record<string, unknown>);
}
