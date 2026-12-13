import { Cart } from "@/models/Cart";
import { MenuItem } from "@/models/MenuItem";
import { Restaurant, isOpenNow } from "@/models/Restaurant";
import { connectDB } from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { serialize } from "./serialize";

export interface SelectedOption {
  groupName: string;
  optionName: string;
  priceDeltaCents: number;
}

export async function getCart(userId: string) {
  await connectDB();
  const cart = await Cart.findOne({ userId }).lean();
  if (!cart) return { userId, restaurantId: null, restaurantName: "", lines: [], groupId: null, subtotalCents: 0, itemCount: 0 };
  const subtotal = cart.lines.reduce((a, l) => a + l.unitPriceCents * l.quantity, 0);
  const itemCount = cart.lines.reduce((a, l) => a + l.quantity, 0);
  return { ...serialize(cart as unknown as Record<string, unknown>), subtotalCents: subtotal, itemCount };
}

async function ensureCart(userId: string) {
  let cart = await Cart.findOne({ userId });
  if (!cart) cart = await Cart.create({ userId, lines: [] });
  return cart;
}

export async function addToCart(
  userId: string,
  input: { restaurantId: string; menuItemId: string; quantity: number; options: SelectedOption[]; specialInstructions: string; replaceCart: boolean; addedBy?: string },
) {
  await connectDB();
  const restaurant = await Restaurant.findById(input.restaurantId).lean();
  if (!restaurant) throw notFound("Restaurant not found");
  const item = await MenuItem.findOne({ _id: input.menuItemId, restaurantId: input.restaurantId }).lean();
  if (!item) throw notFound("Menu item not found");
  if (item.isSoldOut) throw conflict("This item is sold out");

  // Validate modifiers server-side: required groups present, options exist, recompute price.
  const chosen = new Map<string, SelectedOption[]>();
  for (const o of input.options) {
    const arr = chosen.get(o.groupName) ?? [];
    arr.push(o);
    chosen.set(o.groupName, arr);
  }
  let delta = 0;
  const validatedOptions: SelectedOption[] = [];
  for (const group of item.modifiers ?? []) {
    const picks = chosen.get(group.name) ?? [];
    if (group.required && picks.length === 0) throw badRequest(`"${group.name}" is required`);
    if (!group.multi && picks.length > 1) throw badRequest(`"${group.name}" allows one selection`);
    for (const pick of picks) {
      const opt = (group.options ?? []).find((o) => o.name === pick.optionName);
      if (!opt) throw badRequest(`Unknown option "${pick.optionName}" for ${group.name}`);
      delta += opt.priceDeltaCents;
      validatedOptions.push({ groupName: group.name, optionName: opt.name, priceDeltaCents: opt.priceDeltaCents });
    }
  }
  for (const g of chosen.keys()) {
    if (!(item.modifiers ?? []).some((m) => m.name === g)) throw badRequest(`Unknown modifier group "${g}"`);
  }

  const cart = await ensureCart(userId);
  const cartRest = cart.restaurantId ? String(cart.restaurantId) : null;
  if (cartRest && cartRest !== input.restaurantId && cart.lines.length > 0) {
    if (!input.replaceCart) throw conflict("Cart contains items from another restaurant. Pass replaceCart=true to start over.");
    cart.lines = [] as never;
    cart.restaurantId = restaurant._id;
    cart.restaurantName = restaurant.name;
  }
  if (!cart.restaurantId) {
    cart.restaurantId = restaurant._id;
    cart.restaurantName = restaurant.name;
  }
  const unitPrice = item.priceCents + delta;
  const signature = validatedOptions.map((o) => `${o.groupName}:${o.optionName}`).sort().join("|");
  const existing = cart.lines.find(
    (l) => String(l.menuItemId) === input.menuItemId && l.options.map((o) => `${o.groupName}:${o.optionName}`).sort().join("|") === signature && l.specialInstructions === input.specialInstructions,
  );
  if (existing) {
    existing.quantity = Math.min(50, existing.quantity + input.quantity);
  } else {
    cart.lines.push({
      menuItemId: item._id,
      name: item.name,
      basePriceCents: item.priceCents,
      unitPriceCents: unitPrice,
      quantity: input.quantity,
      options: validatedOptions,
      specialInstructions: input.specialInstructions,
      addedBy: input.addedBy ?? "",
    } as never);
  }
  await cart.save();
  return getCart(userId);
}

export async function patchCartLine(userId: string, lineId: string, quantity: number) {
  await connectDB();
  const cart = await Cart.findOne({ userId });
  if (!cart) throw notFound("Cart not found");
  const line = cart.lines.find((l) => String(l._id) === lineId);
  if (!line) throw notFound("Cart line not found");
  if (quantity <= 0) {
    cart.lines = cart.lines.filter((l) => String(l._id) !== lineId) as never;
  } else {
    line.quantity = quantity;
  }
  if (cart.lines.length === 0) {
    cart.restaurantId = null;
    cart.restaurantName = "";
  }
  await cart.save();
  return getCart(userId);
}

export async function removeCartLine(userId: string, lineId: string) {
  return patchCartLine(userId, lineId, 0);
}

export async function clearCart(userId: string) {
  await connectDB();
  const cart = await ensureCart(userId);
  cart.lines = [] as never;
  cart.restaurantId = null;
  cart.restaurantName = "";
  cart.groupId = null;
  await cart.save();
  return getCart(userId);
}

export function assertRestaurantOpen(restaurant: { hours?: unknown }, label = "Restaurant") {
  if (!isOpenNow(restaurant as never)) throw badRequest(`${label} is currently closed`);
}
