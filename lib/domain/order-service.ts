import { Order } from "@/models/Order";
import { Cart } from "@/models/Cart";
import { Restaurant, isOpenNow } from "@/models/Restaurant";
import { User } from "@/models/User";
import { Notification } from "@/models/Notification";
import { GroupOrder } from "@/models/GroupOrder";
import { connectDB } from "@/lib/db";
import { badRequest, conflict, notFound, paymentRequired } from "@/lib/errors";
import { paymentAdapter } from "@/lib/adapters/payment";
import { publish } from "@/lib/events";
import { nextSeq } from "@/models/Counter";
import { percentOf } from "@/lib/money";
import { STATUS_DURATIONS_SEC, nextStatusFor, pickupCodeFor, type Fulfillment, type OrderStatus } from "./types";
import { getOwnedAddress, assertDeliverable } from "./address-service";
import { serialize, serializeList } from "./serialize";

const TAX_PCT = 8;

export async function notify(userId: string, type: string, title: string, body: string, link: string) {
  await Notification.create({ userId, type, title, body, link });
}

async function pickDasher(): Promise<{ id: string; name: string; vehicle: string; rating: number } | null> {
  const dashers = await User.find({ role: "dasher" }).select("name vehicle dasherRating").lean();
  if (dashers.length === 0) return null;
  const d = dashers[Math.floor(Math.random() * dashers.length)];
  return { id: String(d._id), name: d.name, vehicle: d.vehicle || "Bike", rating: d.dasherRating || 4.9 };
}

/** Advance simulated orders whose status timer elapsed. Called on reads (poll-driven). */
export async function advanceOrders(): Promise<void> {
  await connectDB();
  const now = Date.now();
  const active = await Order.find({ status: { $in: ["confirmed", "preparing", "ready", "picked_up", "on_the_way", "scheduled"] } })
    .select("_id status statusChangedAt scheduledFor userId restaurantName dasherId fulfillment")
    .limit(100)
    .lean();
  for (const o of active) {
    if (o.status === "scheduled") {
      if (o.scheduledFor && new Date(o.scheduledFor).getTime() <= now) {
        await transitionOrder(String(o._id), "confirmed", "system");
      }
      continue;
    }
    const dur = STATUS_DURATIONS_SEC[o.status as OrderStatus];
    if (!dur) continue;
    if (now - new Date(o.statusChangedAt).getTime() >= dur * 1000) {
      const nxt = nextStatusFor(o.fulfillment, o.status as OrderStatus);
      if (nxt) await transitionOrder(String(o._id), nxt, "system");
    }
  }
}

export async function transitionOrder(orderId: string, to: OrderStatus, actor: string): Promise<Record<string, unknown>> {
  await connectDB();
  const order = await Order.findById(orderId);
  if (!order) throw notFound("Order not found");
  const from = order.status as OrderStatus;
  order.status = to;
  order.statusChangedAt = new Date();
  order.statusHistory.push({ status: to, at: new Date() });
  if (to === "picked_up" && order.fulfillment !== "pickup" && !order.dasherId) {
    const d = await pickDasher();
    if (d) {
      order.dasherId = d.id as never;
      order.dasherName = d.name;
      order.dasherVehicle = d.vehicle;
      order.dasherRating = d.rating;
    }
  }
  if (to === "delivered" && order.dasherId) {
    await User.updateOne(
      { _id: order.dasherId },
      { $inc: { deliveriesCompleted: 1, earningsCents: 450 } },
    );
  }
  await order.save();
  publish({ type: `order.${to}`, entity: "order", entityId: orderId, version: order.seq, occurredAt: new Date().toISOString(), payload: { from, actor } });
  const isPickup = order.fulfillment === "pickup";
  const titles: Record<string, string> = {
    confirmed: "Order confirmed",
    preparing: "Preparing your food",
    ready: isPickup ? "Ready — head to the counter" : "Ready for pickup",
    picked_up: isPickup ? "Picked up at the counter" : "Dasher picked up your order",
    on_the_way: "On the way",
    delivered: isPickup ? "Collected — enjoy!" : "Delivered",
    cancelled: "Order cancelled",
  };
  await notify(String(order.userId), `order.${to}`, titles[to] ?? to, `${order.restaurantName} · Order #${order.seq}`, `/orders/${orderId}`).catch(() => undefined);
  return serialize(order.toObject() as unknown as Record<string, unknown>);
}

export interface CheckoutInput {
  fulfillment?: Fulfillment;
  addressId?: string;
  tipCents: number;
  cardNumber: string;
  expiry: string;
  cvc: string;
  specialInstructions: string;
  scheduledFor?: string;
  groupId?: string;
}

export async function placeOrder(userId: string, input: CheckoutInput) {
  await connectDB();
  await advanceOrders();
  const cart = await Cart.findOne({ userId }).lean();
  if (!cart || cart.lines.length === 0 || !cart.restaurantId) throw badRequest("Your cart is empty");

  const restaurant = await Restaurant.findById(cart.restaurantId).lean();
  if (!restaurant) throw notFound("Restaurant not found");

  let scheduledFor: Date | null = null;
  if (input.scheduledFor) {
    scheduledFor = new Date(input.scheduledFor);
    if (Number.isNaN(scheduledFor.getTime()) || scheduledFor.getTime() < Date.now() + 5 * 60 * 1000) {
      throw badRequest("Scheduled time must be at least 5 minutes from now");
    }
    if (scheduledFor.getTime() > Date.now() + 7 * 24 * 60 * 60 * 1000) throw badRequest("Scheduled time must be within 7 days");
  } else if (!isOpenNow(restaurant)) {
    throw badRequest(`${restaurant.name} is currently closed`);
  }

  const fulfillment: Fulfillment = input.fulfillment ?? "delivery";
  if (fulfillment === "pickup" && restaurant.supportsPickup === false) {
    throw badRequest(`${restaurant.name} does not offer pickup`);
  }
  if (fulfillment === "pickup" && input.groupId) {
    throw badRequest("Group orders are delivery-only");
  }
  const address = fulfillment === "delivery" ? await getOwnedAddress(userId, input.addressId ?? "") : null;
  if (address) assertDeliverable(address.zip);

  let group: { _id: import("mongoose").Types.ObjectId; hostId: import("mongoose").Types.ObjectId; status: string; members: { name: string }[] } | null = null;
  if (input.groupId) {
    const g = await GroupOrder.findById(input.groupId).lean();
    if (!g) throw notFound("Group order not found");
    if (String(g.hostId) !== userId) throw badRequest("Only the group host can check out");
    if (g.status !== "open") throw conflict("Group order is no longer open");
    group = g;
  }

  const subtotal = cart.lines.reduce((a, l) => a + l.unitPriceCents * l.quantity, 0);
  if (subtotal < restaurant.minOrderCents) {
    throw badRequest(`Minimum order is $${(restaurant.minOrderCents / 100).toFixed(2)} at ${restaurant.name}`);
  }

  const user = await User.findById(userId).select("passActive").lean();
  const passActive = Boolean(user?.passActive);
  const promoActive = restaurant.promoPctOff > 0 && (!restaurant.promoEndsAt || new Date(restaurant.promoEndsAt) > new Date());
  const promoDiscount = promoActive ? percentOf(subtotal, restaurant.promoPctOff) : 0;
  // Pickup: $0 delivery fee, no zone check, and Pass savings are NOT credited (nothing was waived).
  const deliveryFee = fulfillment === "pickup" ? 0 : passActive ? 0 : restaurant.deliveryFeeCents;
  const feeSaved = fulfillment === "delivery" && passActive ? restaurant.deliveryFeeCents : 0;
  const serviceFee = percentOf(subtotal - promoDiscount, restaurant.serviceFeePct);
  const tax = percentOf(subtotal - promoDiscount, TAX_PCT);
  const total = subtotal - promoDiscount + deliveryFee + serviceFee + tax + input.tipCents;

  const payment = await paymentAdapter.charge({
    amountCents: total,
    cardNumber: input.cardNumber,
    expiry: input.expiry,
    cvc: input.cvc,
    customerId: userId,
  });
  if (!payment.approved) throw paymentRequired(payment.declineReason ?? "Payment declined");

  const seq = await nextSeq("order");
  const status: OrderStatus = scheduledFor ? "scheduled" : "confirmed";
  const order = await Order.create({
    seq,
    userId,
    restaurantId: restaurant._id,
    restaurantName: restaurant.name,
    lines: cart.lines.map((l) => ({
      menuItemId: l.menuItemId,
      name: l.name,
      unitPriceCents: l.unitPriceCents,
      quantity: l.quantity,
      options: l.options,
      specialInstructions: l.specialInstructions,
      addedBy: l.addedBy ?? "",
    })),
    subtotalCents: subtotal,
    deliveryFeeCents: deliveryFee,
    serviceFeeCents: serviceFee,
    promoDiscountCents: promoDiscount,
    tipCents: input.tipCents,
    taxCents: tax,
    totalCents: total,
    deliveryFeeSavedCents: feeSaved,
    status,
    statusHistory: [{ status, at: new Date() }],
    statusChangedAt: new Date(),
    fulfillment,
    pickupCode: fulfillment === "pickup" ? pickupCodeFor(seq) : "",
    pickupAddressLine: fulfillment === "pickup" ? restaurant.addressLine ?? "" : "",
    pickupInstructions: fulfillment === "pickup" ? restaurant.pickupInstructions ?? "" : "",
    addressSnapshot: address
      ? {
          label: address.label,
          street: address.street,
          apt: address.apt,
          city: address.city,
          state: address.state,
          zip: address.zip,
        }
      : null,
    paymentLast4: payment.last4,
    paymentTxId: payment.transactionId,
    specialInstructions: input.specialInstructions,
    scheduledFor,
    groupId: group ? group._id : null,
    groupMembers: group ? group.members.map((m) => m.name) : [],
    etaMinutes: fulfillment === "pickup" ? restaurant.etaMinMinutes : restaurant.etaMaxMinutes,
  });

  if (passActive && feeSaved > 0) {
    await User.updateOne({ _id: userId }, { $inc: { passSavingsCents: feeSaved } });
  }
  if (group) {
    await GroupOrder.updateOne({ _id: group._id }, { $set: { status: "checked_out" } });
  }
  await Cart.updateOne({ userId }, { $set: { lines: [], restaurantId: null, restaurantName: "", groupId: null } });
  publish({ type: "order.created", entity: "order", entityId: String(order._id), version: seq, occurredAt: new Date().toISOString(), payload: { fulfillment } });
  await notify(userId, "order.created", scheduledFor ? "Order scheduled" : "Order confirmed", `${restaurant.name} · Order #${seq}${fulfillment === "pickup" ? ` · Pickup ${pickupCodeFor(seq)}` : ""}`, `/orders/${order._id}`).catch(() => undefined);
  return serialize(order.toObject() as unknown as Record<string, unknown>);
}

export async function listOrders(userId: string, limit = 30) {
  await connectDB();
  await advanceOrders();
  const docs = await Order.find({ userId }).sort({ createdAt: -1, _id: -1 }).limit(Math.min(Math.max(limit, 1), 100)).lean();
  return serializeList(docs as unknown as Record<string, unknown>[]);
}

export async function getOrderForUser(userId: string, orderId: string) {
  await connectDB();
  await advanceOrders();
  const doc = await Order.findOne({ _id: orderId, userId }).lean();
  if (!doc) throw notFound("Order not found");
  return serialize(doc as unknown as Record<string, unknown>);
}

export async function cancelOrder(userId: string, orderId: string, reason = "") {
  await connectDB();
  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) throw notFound("Order not found");
  const s = order.status as OrderStatus;
  if (!(s === "confirmed" || s === "preparing" || s === "scheduled")) {
    throw conflict(`Order cannot be cancelled once it is ${s.replace(/_/g, " ")}`);
  }
  order.status = "cancelled";
  order.cancelReason = reason;
  order.statusChangedAt = new Date();
  order.statusHistory.push({ status: "cancelled", at: new Date() });
  await order.save();
  await notify(userId, "order.cancelled", "Order cancelled", `${order.restaurantName} · Order #${order.seq}`, `/orders/${orderId}`).catch(() => undefined);
  return serialize(order.toObject() as unknown as Record<string, unknown>);
}

export async function reorder(userId: string, orderId: string) {
  await connectDB();
  const order = await Order.findOne({ _id: orderId, userId }).lean();
  if (!order) throw notFound("Order not found");
  const restaurant = await Restaurant.findById(order.restaurantId).lean();
  if (!restaurant) throw notFound("Restaurant no longer available");
  const { addToCart } = await import("./cart-service");
  await Cart.updateOne({ userId }, { $set: { lines: [], restaurantId: null, restaurantName: "" } }, { upsert: true });
  let added = 0;
  let skipped = 0;
  for (const line of order.lines) {
    try {
      await addToCart(userId, {
        restaurantId: String(order.restaurantId),
        menuItemId: String(line.menuItemId),
        quantity: line.quantity,
        options: (line.options ?? []).map((o) => {
          const rec = o as unknown as { groupName: string; optionName: string; priceDeltaCents: number };
          return { groupName: rec.groupName, optionName: rec.optionName, priceDeltaCents: rec.priceDeltaCents };
        }),
        specialInstructions: line.specialInstructions ?? "",
        replaceCart: true,
      });
      added += 1;
    } catch {
      skipped += 1;
    }
  }
  const { getCart } = await import("./cart-service");
  return { cart: await getCart(userId), added, skipped };
}

export async function rateOrder(userId: string, orderId: string, restaurantRating?: number, dasherRating?: number) {
  await connectDB();
  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) throw notFound("Order not found");
  if (order.status !== "delivered") throw conflict("You can rate an order after delivery");
  if (restaurantRating) {
    order.restaurantRating = restaurantRating;
    const r = await Restaurant.findById(order.restaurantId);
    if (r) {
      const n = r.ratingCount + 1;
      r.rating = Math.round(((r.rating * r.ratingCount + restaurantRating) / n) * 10) / 10;
      r.ratingCount = n;
      await r.save();
    }
  }
  if (dasherRating && order.dasherId) {
    order.dasherRatingGiven = dasherRating;
    const d = await User.findById(order.dasherId);
    if (d) {
      const n = (d.dasherRatingCount ?? 0) + 1;
      d.dasherRating = Math.round((((d.dasherRating || 5) * (d.dasherRatingCount ?? 0) + dasherRating) / n) * 10) / 10;
      d.dasherRatingCount = n;
      await d.save();
    }
  }
  order.ratedAt = new Date();
  await order.save();
  return serialize(order.toObject() as unknown as Record<string, unknown>);
}
