import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

/** A named favorites collection. The built-in "Favorites" collection is implicit (no doc). */
const favoriteCollectionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
  },
  { timestamps: true, strict: true },
);

favoriteCollectionSchema.index({ userId: 1, name: 1 }, { unique: true });

export type FavoriteCollectionDoc = InferSchemaType<typeof favoriteCollectionSchema> & { _id: Types.ObjectId };
export const FavoriteCollection = ((models.FavoriteCollection as Model<FavoriteCollectionDoc>) ?? model<FavoriteCollectionDoc>("FavoriteCollection", favoriteCollectionSchema)) as Model<FavoriteCollectionDoc>;
