import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(120),
    password: z.string().min(8).max(72),
    name: z.string().trim().min(1).max(80),
    role: z.enum(["customer", "partner", "dasher"]).default("customer"),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(120),
    password: z.string().min(1).max(72),
  })
  .strict();

export const addressCreateSchema = z
  .object({
    label: z.string().trim().min(1).max(40),
    street: z.string().trim().min(1).max(120),
    apt: z.string().trim().max(40).default(""),
    city: z.string().trim().min(1).max(60),
    state: z.string().trim().min(1).max(20),
    zip: z.string().trim().min(3).max(10),
    instructions: z.string().trim().max(200).default(""),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const addressPatchSchema = z
  .object({
    label: z.string().trim().min(1).max(40).optional(),
    street: z.string().trim().min(1).max(120).optional(),
    apt: z.string().trim().max(40).optional(),
    city: z.string().trim().min(1).max(60).optional(),
    state: z.string().trim().min(1).max(20).optional(),
    zip: z.string().trim().min(3).max(10).optional(),
    instructions: z.string().trim().max(200).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Empty patch" });

export const selectedOptionSchema = z
  .object({
    groupName: z.string().trim().min(1).max(60),
    optionName: z.string().trim().min(1).max(60),
    priceDeltaCents: z.number().int().min(-100000).max(100000),
  })
  .strict();

export const cartAddSchema = z
  .object({
    restaurantId: objectId,
    menuItemId: objectId,
    quantity: z.number().int().min(1).max(50).default(1),
    options: z.array(selectedOptionSchema).max(20).default([]),
    specialInstructions: z.string().trim().max(300).default(""),
    replaceCart: z.boolean().default(false),
  })
  .strict();

export const cartLinePatchSchema = z
  .object({
    quantity: z.number().int().min(0).max(50),
  })
  .strict();

export const checkoutSchema = z
  .object({
    addressId: objectId,
    tipCents: z.number().int().min(0).max(100000).default(0),
    cardNumber: z.string().trim().min(12).max(24),
    expiry: z.string().trim().min(4).max(8),
    cvc: z.string().trim().min(3).max(6),
    specialInstructions: z.string().trim().max(300).default(""),
    scheduledFor: z.string().datetime().optional(),
    groupId: objectId.optional(),
  })
  .strict();

export const ratingSchema = z
  .object({
    restaurantRating: z.number().int().min(1).max(5).optional(),
    dasherRating: z.number().int().min(1).max(5).optional(),
  })
  .strict()
  .refine((v) => v.restaurantRating !== undefined || v.dasherRating !== undefined, { message: "Provide at least one rating" });

export const collectionNameSchema = z.string().trim().min(1).max(40);

export const favoriteSchema = z
  .object({
    restaurantId: objectId.optional(),
    menuItemId: objectId.optional(),
    collection: collectionNameSchema.optional(),
  })
  .strict()
  .refine((v) => Boolean(v.restaurantId) !== Boolean(v.menuItemId), {
    message: "Provide exactly one of restaurantId or menuItemId",
  });

export const favoriteMoveSchema = z
  .object({
    restaurantId: objectId.optional(),
    menuItemId: objectId.optional(),
    collection: collectionNameSchema.optional(),
    toCollection: collectionNameSchema,
  })
  .strict()
  .refine((v) => Boolean(v.restaurantId) !== Boolean(v.menuItemId), {
    message: "Provide exactly one of restaurantId or menuItemId",
  });

export const collectionCreateSchema = z.object({ name: collectionNameSchema }).strict();
export const collectionRenameSchema = z.object({ from: collectionNameSchema, to: collectionNameSchema }).strict();

export const groupCreateSchema = z.object({ restaurantId: objectId }).strict();
export const groupJoinSchema = z.object({ code: z.string().trim().min(4).max(12) }).strict();

export const menuItemCreateSchema = z
  .object({
    category: z.string().trim().min(1).max(60),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).default(""),
    priceCents: z.number().int().min(0).max(1000000),
    isSoldOut: z.boolean().default(false),
    calories: z.number().int().min(0).max(10000).default(0),
    proteinGrams: z.number().int().min(0).max(1000).default(0),
    allergens: z.array(z.string().trim().max(30)).max(12).default([]),
  })
  .strict();

export const menuItemPatchSchema = z
  .object({
    category: z.string().trim().min(1).max(60).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    priceCents: z.number().int().min(0).max(1000000).optional(),
    isSoldOut: z.boolean().optional(),
    calories: z.number().int().min(0).max(10000).optional(),
    proteinGrams: z.number().int().min(0).max(1000).optional(),
    allergens: z.array(z.string().trim().max(30)).max(12).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Empty patch" });

export const partnerStatusSchema = z
  .object({
    status: z.enum(["preparing", "ready", "cancelled"]),
  })
  .strict();

export const profilePatchSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    phone: z.string().trim().max(24).optional(),
    dietaryPrefs: z.array(z.string().trim().max(30)).max(12).optional(),
    allergenAvoid: z.array(z.string().trim().max(30)).max(12).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Empty patch" });

export const passToggleSchema = z.object({ active: z.boolean() }).strict();
