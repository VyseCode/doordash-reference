import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const modifierOptionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    priceDeltaCents: { type: Number, default: 0 },
  },
  { _id: false },
);

const modifierGroupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    required: { type: Boolean, default: false },
    multi: { type: Boolean, default: false },
    options: { type: [modifierOptionSchema], default: [] },
  },
  { _id: false },
);

const menuItemSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    priceCents: { type: Number, required: true, min: 0 },
    gradient: { type: String, default: "linear-gradient(135deg,#fb923c,#f43f5e)" },
    isSoldOut: { type: Boolean, default: false },
    isPopular: { type: Boolean, default: false },
    calories: { type: Number, default: 0, min: 0 },
    proteinGrams: { type: Number, default: 0, min: 0 },
    allergens: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    modifiers: { type: [modifierGroupSchema], default: [] },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, strict: true },
);

menuItemSchema.index({ restaurantId: 1, category: 1, sortOrder: 1, _id: 1 });
menuItemSchema.index({ name: "text", description: "text", category: "text" });

export type MenuItemDoc = InferSchemaType<typeof menuItemSchema> & { _id: Types.ObjectId };
export const MenuItem = ((models.MenuItem as Model<MenuItemDoc>) ?? model<MenuItemDoc>("MenuItem", menuItemSchema)) as Model<MenuItemDoc>;
