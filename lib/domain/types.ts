export type OrderStatus =
  | "scheduled"
  | "confirmed"
  | "preparing"
  | "ready"
  | "picked_up"
  | "on_the_way"
  | "delivered"
  | "cancelled";

export const ORDER_PIPELINE: OrderStatus[] = ["confirmed", "preparing", "ready", "picked_up", "on_the_way", "delivered"];

/** Pickup orders skip the dasher leg: ready → picked_up (customer-collected) → delivered (collected). */
export const PICKUP_PIPELINE: OrderStatus[] = ["confirmed", "preparing", "ready", "picked_up", "delivered"];

export type Fulfillment = "delivery" | "pickup";

export const FULFILLMENT_LABELS: Record<Fulfillment, string> = {
  delivery: "Delivery",
  pickup: "Pickup",
};

export function pipelineFor(fulfillment: Fulfillment | string | undefined): OrderStatus[] {
  return fulfillment === "pickup" ? PICKUP_PIPELINE : ORDER_PIPELINE;
}

export function nextStatusFor(fulfillment: Fulfillment | string | undefined, status: OrderStatus): OrderStatus | null {
  const pipe = pipelineFor(fulfillment);
  const i = pipe.indexOf(status);
  if (i < 0 || i >= pipe.length - 1) return null;
  return pipe[i + 1];
}

/** Simulated pickup counter code shown on the tracking page ("show this code at counter"). */
export function pickupCodeFor(seq: number): string {
  return `PK-${String(seq).padStart(4, "0")}`;
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  scheduled: "Scheduled",
  confirmed: "Confirmed",
  preparing: "Preparing your food",
  ready: "Ready for pickup",
  picked_up: "Picked up",
  on_the_way: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Seconds each status lasts before auto-advancing (simulated delivery). */
export const STATUS_DURATIONS_SEC: Partial<Record<OrderStatus, number>> = {
  confirmed: 20,
  preparing: 35,
  ready: 15,
  picked_up: 25,
  on_the_way: 40,
};

export function nextStatus(status: OrderStatus): OrderStatus | null {
  return nextStatusFor("delivery", status);
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (to === "cancelled") return from === "confirmed" || from === "preparing" || from === "scheduled";
  return nextStatus(from) === to;
}

export const ALLERGENS = ["nuts", "dairy", "gluten", "shellfish", "soy", "egg", "fish", "sesame"] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const CUISINES = [
  "american",
  "mexican",
  "italian",
  "chinese",
  "japanese",
  "indian",
  "thai",
  "mediterranean",
  "korean",
  "pizza",
  "burgers",
  "sushi",
  "healthy",
  "desserts",
  "coffee",
  "sandwiches",
] as const;
export type Cuisine = (typeof CUISINES)[number];

export const DELIVERY_ZONES = ["94110", "94107", "94103", "94114", "94115", "94117", "94122", "94118", "94131", "94134"] as const;

export function isInZone(zip: string): boolean {
  return (DELIVERY_ZONES as readonly string[]).includes(zip.trim());
}
