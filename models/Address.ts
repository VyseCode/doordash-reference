import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const addressSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    label: { type: String, required: true, trim: true, maxlength: 40 },
    street: { type: String, required: true, trim: true, maxlength: 120 },
    apt: { type: String, trim: true, maxlength: 40, default: "" },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    state: { type: String, required: true, trim: true, maxlength: 20 },
    zip: { type: String, required: true, trim: true, maxlength: 10 },
    instructions: { type: String, trim: true, maxlength: 200, default: "" },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true, strict: true },
);

addressSchema.index({ userId: 1, createdAt: -1 });

export type AddressDoc = InferSchemaType<typeof addressSchema> & { _id: Types.ObjectId };
export const Address = ((models.Address as Model<AddressDoc>) ?? model<AddressDoc>("Address", addressSchema)) as Model<AddressDoc>;
