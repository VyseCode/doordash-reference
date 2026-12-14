import { models, model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

export const DEFAULT_COLLECTION = "Favorites";

const favoriteSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // Exactly one of restaurantId / menuItemId is set (enforced in the service + Zod).
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
    menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", default: null },
    collection: { type: String, trim: true, maxlength: 40, default: DEFAULT_COLLECTION },
  },
  { timestamps: true, strict: true },
);

// One favorite per target per collection; the same restaurant/dish may live in several collections.
favoriteSchema.index(
  { userId: 1, restaurantId: 1, collection: 1 },
  { unique: true, partialFilterExpression: { restaurantId: { $type: "objectId" } } },
);
favoriteSchema.index(
  { userId: 1, menuItemId: 1, collection: 1 },
  { unique: true, partialFilterExpression: { menuItemId: { $type: "objectId" } } },
);
favoriteSchema.index({ userId: 1, collection: 1, createdAt: -1 });

export type FavoriteDoc = InferSchemaType<typeof favoriteSchema> & { _id: Types.ObjectId };
export const Favorite = ((models.Favorite as Model<FavoriteDoc>) ?? model<FavoriteDoc>("Favorite", favoriteSchema)) as Model<FavoriteDoc>;
