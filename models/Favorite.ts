import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const favoriteSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
  },
  { timestamps: true, strict: true },
);

favoriteSchema.index({ userId: 1, restaurantId: 1 }, { unique: true });
favoriteSchema.index({ userId: 1, createdAt: -1 });

export type FavoriteDoc = InferSchemaType<typeof favoriteSchema> & { _id: Types.ObjectId };
export const Favorite = ((models.Favorite as Model<FavoriteDoc>) ?? model<FavoriteDoc>("Favorite", favoriteSchema)) as Model<FavoriteDoc>;
