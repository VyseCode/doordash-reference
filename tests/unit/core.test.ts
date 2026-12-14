import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatMoney, percentOf, splitCents } from "@/lib/money";
import { clampLimit, clampPage, encodeCursor, decodeCursor, cursorFilter } from "@/lib/pagination";
import { escapeRegex, sanitizeQuery } from "@/lib/search";
import { nextStatus, canTransition, ORDER_PIPELINE, isInZone } from "@/lib/domain/types";
import {
  registerSchema, loginSchema, addressCreateSchema, addressPatchSchema,
  cartAddSchema, checkoutSchema, ratingSchema, menuItemCreateSchema, partnerStatusSchema,
  favoriteSchema, favoriteMoveSchema, collectionCreateSchema, collectionRenameSchema,
} from "@/lib/domain/validation";
import { normalizeCollection, groupByCollection } from "@/lib/domain/favorite-service";
import { SimulatedPaymentAdapter } from "@/lib/adapters/payment";
import { serialize } from "@/lib/domain/serialize";

describe("money (integer cents)", () => {
  it("formats cents", () => {
    assert.equal(formatMoney(0), "$0.00");
    assert.equal(formatMoney(1295), "$12.95");
    assert.equal(formatMoney(-250), "-$2.50");
  });
  it("percentOf rounds to nearest cent", () => {
    assert.equal(percentOf(1000, 15), 150);
    assert.equal(percentOf(999, 10), 100);
    assert.equal(percentOf(0, 20), 0);
  });
  it("splitCents sums exactly (largest remainder)", () => {
    const parts = splitCents(1000, [1, 1, 1]);
    assert.equal(parts.reduce((a, b) => a + b, 0), 1000);
    assert.deepEqual(splitCents(100, [1, 3]), [25, 75]);
    assert.deepEqual(splitCents(101, [1, 1]), [51, 50]);
    assert.deepEqual(splitCents(500, []), []);
    assert.deepEqual(splitCents(500, [0, 0]), [0, 0]);
  });
});

describe("pagination clamps + cursor", () => {
  it("clamps limit to [1, max]", () => {
    assert.equal(clampLimit("500"), 100);
    assert.equal(clampLimit("0"), 1);
    assert.equal(clampLimit(null), 20);
    assert.equal(clampLimit("abc"), 20);
    assert.equal(clampLimit("10", 20, 60), 10);
  });
  it("clamps page", () => {
    assert.equal(clampPage("999999"), 10000);
    assert.equal(clampPage("-3"), 1);
    assert.equal(clampPage(null), 1);
  });
  it("cursor round-trips and rejects tampering", () => {
    const c = encodeCursor({ createdAt: "2026-01-01T00:00:00.000Z", id: "abc123" });
    assert.deepEqual(decodeCursor(c), { createdAt: "2026-01-01T00:00:00.000Z", id: "abc123" });
    assert.equal(decodeCursor("!!!not-base64!!!"), null);
    assert.equal(decodeCursor(null), null);
    const f = cursorFilter(decodeCursor(c));
    assert.ok(Array.isArray((f as { $or: unknown[] }).$or));
    assert.deepEqual(cursorFilter(null), {});
  });
});

describe("search safety", () => {
  it("escapes regex metacharacters", () => {
    assert.equal(escapeRegex("a.b*c"), "a\\.b\\*c");
    assert.equal(escapeRegex(".*"), "\\.\\*");
    assert.equal(escapeRegex("[x]"), "\\[x\\]");
  });
  it("sanitizes query length", () => {
    assert.equal(sanitizeQuery("  hi  "), "hi");
    assert.equal(sanitizeQuery("x".repeat(200)).length, 100);
    assert.equal(sanitizeQuery(null), "");
  });
});

describe("order status machine", () => {
  it("walks the pipeline in order", () => {
    assert.equal(nextStatus("confirmed"), "preparing");
    assert.equal(nextStatus("preparing"), "ready");
    assert.equal(nextStatus("ready"), "picked_up");
    assert.equal(nextStatus("picked_up"), "on_the_way");
    assert.equal(nextStatus("on_the_way"), "delivered");
    assert.equal(nextStatus("delivered"), null);
    assert.equal(nextStatus("cancelled"), null);
    assert.equal(nextStatus("scheduled"), null);
  });
  it("allows cancel only from early states", () => {
    assert.equal(canTransition("confirmed", "cancelled"), true);
    assert.equal(canTransition("preparing", "cancelled"), true);
    assert.equal(canTransition("scheduled", "cancelled"), true);
    assert.equal(canTransition("picked_up", "cancelled"), false);
    assert.equal(canTransition("delivered", "cancelled"), false);
  });
  it("rejects skipping steps", () => {
    assert.equal(canTransition("confirmed", "delivered"), false);
    assert.equal(canTransition("confirmed", "preparing"), true);
  });
  it("pipeline order is stable", () => {
    assert.deepEqual(ORDER_PIPELINE, ["confirmed", "preparing", "ready", "picked_up", "on_the_way", "delivered"]);
  });
});

describe("delivery zones", () => {
  it("accepts seeded zips, rejects others", () => {
    assert.equal(isInZone("94110"), true);
    assert.equal(isInZone(" 94107 "), true);
    assert.equal(isInZone("10001"), false);
    assert.equal(isInZone(""), false);
  });
});

describe("zod schemas", () => {
  it("register: valid, weak password, bad email, unknown field", () => {
    assert.ok(registerSchema.safeParse({ email: "A@B.COM", password: "password123", name: "A" }).success);
    assert.equal(registerSchema.safeParse({ email: "a@b.com", password: "short", name: "A" }).success, false);
    assert.equal(registerSchema.safeParse({ email: "nope", password: "password123", name: "A" }).success, false);
    assert.equal(registerSchema.safeParse({ email: "a@b.com", password: "password123", name: "A", role2: "x" }).success, false);
  });
  it("register normalizes email to lowercase", () => {
    const r = registerSchema.parse({ email: "  USER@Example.COM ", password: "password123", name: "U" });
    assert.equal(r.email, "user@example.com");
  });
  it("login requires both fields", () => {
    assert.equal(loginSchema.safeParse({ email: "a@b.com" }).success, false);
    assert.ok(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success);
  });
  it("address create + patch (empty patch rejected, locked fields rejected)", () => {
    const base = { label: "Home", street: "1 Main", city: "SF", state: "CA", zip: "94110" };
    assert.ok(addressCreateSchema.safeParse(base).success);
    assert.equal(addressPatchSchema.safeParse({}).success, false);
    assert.equal(addressPatchSchema.safeParse({ userId: "x" }).success, false);
    assert.ok(addressPatchSchema.safeParse({ label: "Work" }).success);
  });
  it("cart add validates ids and quantity bounds", () => {
    const id = "507f1f77bcf86cd799439011";
    assert.ok(cartAddSchema.safeParse({ restaurantId: id, menuItemId: id }).success);
    assert.equal(cartAddSchema.safeParse({ restaurantId: "nope", menuItemId: id }).success, false);
    assert.equal(cartAddSchema.safeParse({ restaurantId: id, menuItemId: id, quantity: 51 }).success, false);
    assert.equal(cartAddSchema.safeParse({ restaurantId: id, menuItemId: id, quantity: 0 }).success, false);
  });
  it("checkout validates card + tip bounds", () => {
    const id = "507f1f77bcf86cd799439011";
    assert.ok(checkoutSchema.safeParse({ addressId: id, cardNumber: "4242424242424242", expiry: "12/28", cvc: "123" }).success);
    assert.equal(checkoutSchema.safeParse({ addressId: id, cardNumber: "42", expiry: "12/28", cvc: "123" }).success, false);
    assert.equal(checkoutSchema.safeParse({ addressId: id, cardNumber: "4242424242424242", expiry: "12/28", cvc: "123", tipCents: -5 }).success, false);
  });
  it("rating requires at least one score 1..5", () => {
    assert.equal(ratingSchema.safeParse({}).success, false);
    assert.ok(ratingSchema.safeParse({ restaurantRating: 5 }).success);
    assert.equal(ratingSchema.safeParse({ restaurantRating: 6 }).success, false);
    assert.equal(ratingSchema.safeParse({ dasherRating: 0 }).success, false);
  });
  it("menu item create enforces non-negative price", () => {
    assert.ok(menuItemCreateSchema.safeParse({ category: "Mains", name: "X", priceCents: 100 }).success);
    assert.equal(menuItemCreateSchema.safeParse({ category: "Mains", name: "X", priceCents: -1 }).success, false);
  });
  it("partner status enum is locked", () => {
    assert.ok(partnerStatusSchema.safeParse({ status: "ready" }).success);
    assert.equal(partnerStatusSchema.safeParse({ status: "delivered" }).success, false);
  });
  it("favorite schema: exactly one target, optional collection", () => {
    const id = "507f1f77bcf86cd799439011";
    assert.ok(favoriteSchema.safeParse({ restaurantId: id }).success);
    assert.ok(favoriteSchema.safeParse({ menuItemId: id }).success);
    assert.ok(favoriteSchema.safeParse({ menuItemId: id, collection: "Date night" }).success);
    assert.equal(favoriteSchema.safeParse({}).success, false);
    assert.equal(favoriteSchema.safeParse({ restaurantId: id, menuItemId: id }).success, false);
    assert.equal(favoriteSchema.safeParse({ restaurantId: id, userId: id }).success, false);
    assert.equal(favoriteSchema.safeParse({ menuItemId: id, collection: "x".repeat(41) }).success, false);
  });
  it("favorite move + collection schemas", () => {
    const id = "507f1f77bcf86cd799439011";
    assert.ok(favoriteMoveSchema.safeParse({ restaurantId: id, toCollection: "Weeknight go-tos" }).success);
    assert.equal(favoriteMoveSchema.safeParse({ restaurantId: id }).success, false);
    assert.ok(collectionCreateSchema.safeParse({ name: "Date night" }).success);
    assert.equal(collectionCreateSchema.safeParse({ name: "  " }).success, false);
    assert.ok(collectionRenameSchema.safeParse({ from: "A", to: "B" }).success);
    assert.equal(collectionRenameSchema.safeParse({ from: "A" }).success, false);
  });
});

describe("favorites collections (issue #11)", () => {
  it("normalizeCollection defaults blank names and collapses whitespace", () => {
    assert.equal(normalizeCollection(undefined), "Favorites");
    assert.equal(normalizeCollection(""), "Favorites");
    assert.equal(normalizeCollection("   "), "Favorites");
    assert.equal(normalizeCollection("  Date   night "), "Date night");
    assert.equal(normalizeCollection("x".repeat(50)).length, 40);
  });
  it("groupByCollection groups by collection with Favorites first", () => {
    const docs = [
      { collection: "Weeknight go-tos", id: 1 },
      { collection: "Favorites", id: 2 },
      { collection: "Date night", id: 3 },
      { collection: "Weeknight go-tos", id: 4 },
      { id: 5 },
    ];
    const grouped = groupByCollection(docs);
    assert.deepEqual(grouped.map((g) => g.collection), ["Favorites", "Date night", "Weeknight go-tos"]);
    assert.deepEqual(grouped[0].items.map((i) => i.id), [2, 5]);
    assert.deepEqual(grouped[2].items.map((i) => i.id), [1, 4]);
  });
});

describe("simulated payment adapter", () => {
  const adapter = new SimulatedPaymentAdapter();
  const base = { amountCents: 2500, expiry: "12/28", cvc: "123", customerId: "u1" };
  it("approves 4242 test card", async () => {
    const r = await adapter.charge({ ...base, cardNumber: "4242 4242 4242 4242" });
    assert.equal(r.approved, true);
    assert.equal(r.last4, "4242");
  });
  it("declines 4000…0002 test card", async () => {
    const r = await adapter.charge({ ...base, cardNumber: "4000 0000 0000 0002" });
    assert.equal(r.approved, false);
    assert.ok(r.declineReason);
  });
  it("declines Luhn-invalid numbers", async () => {
    const r = await adapter.charge({ ...base, cardNumber: "1234 5678 9012 3456" });
    assert.equal(r.approved, false);
  });
  it("approves Mastercard test card", async () => {
    const r = await adapter.charge({ ...base, cardNumber: "5555 5555 5555 4444" });
    assert.equal(r.approved, true);
    assert.equal(r.last4, "4444");
  });
});

describe("serialize (no leakage)", () => {
  it("strips passwordHash, seedKey, __v and converts dates/ids", () => {
    const out = serialize({
      _id: "507f1f77bcf86cd799439011",
      email: "a@b.com",
      passwordHash: "secret",
      seedKey: "user:x",
      __v: 3,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      nested: [{ passwordHash: "no", ok: 1 }],
    } as unknown as Record<string, unknown>);
    assert.equal(out.passwordHash, undefined);
    assert.equal(out.seedKey, undefined);
    assert.equal(out.__v, undefined);
    assert.equal(out.createdAt, "2026-01-01T00:00:00.000Z");
    assert.equal((out.nested as Record<string, unknown>[])[0].passwordHash, undefined);
  });
});
