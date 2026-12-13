import { models, model, Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, trim: true, maxlength: 24, default: "" },
    role: { type: String, enum: ["customer", "partner", "dasher"], default: "customer", required: true },
    dietaryPrefs: { type: [String], default: [] },
    allergenAvoid: { type: [String], default: [] },
    passActive: { type: Boolean, default: false },
    passSince: { type: Date, default: null },
    passSavingsCents: { type: Number, default: 0 },
    vehicle: { type: String, trim: true, default: "" },
    dasherRating: { type: Number, default: 5 },
    dasherRatingCount: { type: Number, default: 0 },
    deliveriesCompleted: { type: Number, default: 0 },
    earningsCents: { type: Number, default: 0 },
  },
  { timestamps: true, strict: true },
);

userSchema.index({ role: 1, createdAt: -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = ((models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema)) as Model<UserDoc>;
