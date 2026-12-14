import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const dayHoursSchema = new Schema(
  {
    open: { type: Number, default: 0 }, // minutes from midnight
    close: { type: Number, default: 1439 },
    closed: { type: Boolean, default: false },
  },
  { _id: false },
);

const restaurantSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    cuisine: { type: String, required: true, trim: true, lowercase: true },
    categories: { type: [String], default: [] },
    description: { type: String, trim: true, maxlength: 400, default: "" },
    addressLine: { type: String, trim: true, maxlength: 160, default: "" },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    deliveryFeeCents: { type: Number, required: true, min: 0 },
    serviceFeePct: { type: Number, default: 10, min: 0, max: 30 },
    minOrderCents: { type: Number, default: 0, min: 0 },
    etaMinMinutes: { type: Number, default: 15, min: 1 },
    etaMaxMinutes: { type: Number, default: 30, min: 1 },
    distanceMiles: { type: Number, default: 1.5, min: 0 },
    gradient: { type: String, default: "linear-gradient(135deg,#f59e0b,#ef4444)" },
    supportsPickup: { type: Boolean, default: true },
    pickupInstructions: { type: String, trim: true, maxlength: 200, default: "" },
    promoText: { type: String, trim: true, maxlength: 80, default: "" },
    promoPctOff: { type: Number, default: 0, min: 0, max: 90 },
    promoEndsAt: { type: Date, default: null },
    hours: { type: [dayHoursSchema], default: [] }, // index 0=Sun..6=Sat
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, strict: true },
);

restaurantSchema.index({ cuisine: 1, rating: -1 });
restaurantSchema.index({ isActive: 1, rating: -1, _id: -1 });
restaurantSchema.index({ name: "text", cuisine: "text", description: "text" });

export type RestaurantDoc = InferSchemaType<typeof restaurantSchema> & { _id: Types.ObjectId };
export const Restaurant = ((models.Restaurant as Model<RestaurantDoc>) ?? model<RestaurantDoc>("Restaurant", restaurantSchema)) as Model<RestaurantDoc>;

/** Simulated open/closed: hours are minutes-from-midnight per weekday; close<=open means past midnight. */
export function isOpenNow(r: RestaurantDoc, now = new Date()): boolean {
  if (!r.isActive) return false;
  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();
  const today = r.hours?.[day];
  if (!today || today.closed) {
    // check yesterday spilling past midnight
    const y = r.hours?.[(day + 6) % 7];
    if (y && !y.closed && y.close <= y.open && mins < y.close) return true;
    return false;
  }
  if (today.close <= today.open) return mins >= today.open || mins < today.close;
  return mins >= today.open && mins < today.close;
}
