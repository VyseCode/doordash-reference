import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const orderLineSchema = new Schema(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
    name: { type: String, required: true },
    unitPriceCents: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    options: { type: [Schema.Types.Mixed], default: [] },
    specialInstructions: { type: String, default: "" },
    addedBy: { type: String, default: "" },
  },
  { _id: false },
);

const statusEventSchema = new Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, required: true },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    seq: { type: Number, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
    restaurantName: { type: String, required: true },
    dasherId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    dasherName: { type: String, default: "" },
    dasherVehicle: { type: String, default: "" },
    dasherRating: { type: Number, default: 0 },
    lines: { type: [orderLineSchema], required: true },
    subtotalCents: { type: Number, required: true, min: 0 },
    deliveryFeeCents: { type: Number, required: true, min: 0 },
    serviceFeeCents: { type: Number, required: true, min: 0 },
    promoDiscountCents: { type: Number, default: 0, min: 0 },
    tipCents: { type: Number, default: 0, min: 0 },
    taxCents: { type: Number, default: 0, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    deliveryFeeSavedCents: { type: Number, default: 0, min: 0 },
    fulfillment: { type: String, enum: ["delivery", "pickup"], default: "delivery", required: true },
    pickupCode: { type: String, default: "" },
    pickupAddressLine: { type: String, default: "" },
    pickupInstructions: { type: String, default: "" },
    status: { type: String, required: true, default: "confirmed" },
    statusHistory: { type: [statusEventSchema], default: [] },
    statusChangedAt: { type: Date, required: true },
    addressSnapshot: { type: Schema.Types.Mixed, default: null },
    paymentLast4: { type: String, default: "" },
    paymentTxId: { type: String, default: "" },
    specialInstructions: { type: String, trim: true, maxlength: 300, default: "" },
    scheduledFor: { type: Date, default: null },
    groupId: { type: Schema.Types.ObjectId, ref: "GroupOrder", default: null },
    groupMembers: { type: [String], default: [] },
    restaurantRating: { type: Number, default: 0 },
    dasherRatingGiven: { type: Number, default: 0 },
    ratedAt: { type: Date, default: null },
    cancelReason: { type: String, default: "" },
    etaMinutes: { type: Number, default: 30 },
  },
  { timestamps: true, strict: true },
);

orderSchema.index({ userId: 1, createdAt: -1, _id: -1 });
orderSchema.index({ restaurantId: 1, createdAt: -1, _id: -1 });
orderSchema.index({ status: 1, statusChangedAt: 1 });
orderSchema.index({ dasherId: 1, createdAt: -1 });

export type OrderDoc = InferSchemaType<typeof orderSchema> & { _id: Types.ObjectId };
export const Order = ((models.Order as Model<OrderDoc>) ?? model<OrderDoc>("Order", orderSchema)) as Model<OrderDoc>;
