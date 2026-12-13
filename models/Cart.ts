import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const selectedOptionSchema = new Schema(
  {
    groupName: { type: String, required: true },
    optionName: { type: String, required: true },
    priceDeltaCents: { type: Number, default: 0 },
  },
  { _id: false },
);

const cartLineSchema = new Schema(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
    name: { type: String, required: true },
    basePriceCents: { type: Number, required: true, min: 0 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 50 },
    options: { type: [selectedOptionSchema], default: [] },
    specialInstructions: { type: String, trim: true, maxlength: 300, default: "" },
    addedBy: { type: String, trim: true, maxlength: 80, default: "" },
  },
  { _id: true },
);

const cartSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
    restaurantName: { type: String, default: "" },
    lines: { type: [cartLineSchema], default: [] },
    groupId: { type: Schema.Types.ObjectId, ref: "GroupOrder", default: null },
  },
  { timestamps: true, strict: true },
);

export type CartDoc = InferSchemaType<typeof cartSchema> & { _id: Types.ObjectId };
export const Cart = ((models.Cart as Model<CartDoc>) ?? model<CartDoc>("Cart", cartSchema)) as Model<CartDoc>;
