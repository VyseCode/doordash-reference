import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const notificationSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true },
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, default: "", maxlength: 300 },
    link: { type: String, default: "" },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true, strict: true },
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1, _id: -1 });

export type NotificationDoc = InferSchemaType<typeof notificationSchema> & { _id: Types.ObjectId };
export const Notification = ((models.Notification as Model<NotificationDoc>) ?? model<NotificationDoc>("Notification", notificationSchema)) as Model<NotificationDoc>;
