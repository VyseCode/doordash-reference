import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const memberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const groupOrderSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    hostId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    hostName: { type: String, required: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
    restaurantName: { type: String, required: true },
    status: { type: String, enum: ["open", "checked_out", "cancelled"], default: "open" },
    members: { type: [memberSchema], default: [] },
    deadlineMinutes: { type: Number, default: 15 },
    createdAtCustom: { type: Date, default: Date.now },
  },
  { timestamps: true, strict: true },
);

groupOrderSchema.index({ hostId: 1, createdAt: -1 });

export type GroupOrderDoc = InferSchemaType<typeof groupOrderSchema> & { _id: Types.ObjectId };
export const GroupOrder = ((models.GroupOrder as Model<GroupOrderDoc>) ?? model<GroupOrderDoc>("GroupOrder", groupOrderSchema)) as Model<GroupOrderDoc>;
