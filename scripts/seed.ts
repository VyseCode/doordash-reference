/**
 * Idempotent seed for Dashbite (doordash_ref).
 * Every doc carries a unique seedKey; upsert via $setOnInsert so running
 * twice is a no-op. Guard refuses any DB not ending in `_ref`.
 */
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB, dbName } from "@/lib/db";
import { User } from "@/models/User";
import { Restaurant } from "@/models/Restaurant";
import { MenuItem } from "@/models/MenuItem";
import { Address } from "@/models/Address";
import { Favorite } from "@/models/Favorite";
import { FavoriteCollection } from "@/models/FavoriteCollection";
import { Order } from "@/models/Order";
import { Notification } from "@/models/Notification";
import { GroupOrder } from "@/models/GroupOrder";
import { nextSeq } from "@/models/Counter";

const DEMO_PASSWORD = "Demo1234!";

function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

const GRADIENTS = [
  "linear-gradient(135deg,#f59e0b,#ef4444)",
  "linear-gradient(135deg,#fb923c,#f43f5e)",
  "linear-gradient(135deg,#22c55e,#0ea5e9)",
  "linear-gradient(135deg,#a855f7,#ec4899)",
  "linear-gradient(135deg,#06b6d4,#3b82f6)",
  "linear-gradient(135deg,#eab308,#f97316)",
  "linear-gradient(135deg,#14b8a6,#84cc16)",
  "linear-gradient(135deg,#f43f5e,#8b5cf6)",
];

interface MenuSpec {
  category: string;
  name: string;
  description: string;
  priceCents: number;
  calories?: number;
  proteinGrams?: number;
  allergens?: string[];
  tags?: string[];
  isPopular?: boolean;
  isSoldOut?: boolean;
  modifiers?: { name: string; required?: boolean; multi?: boolean; options: { name: string; priceDeltaCents: number }[] }[];
}

interface RestaurantSpec {
  slug: string;
  name: string;
  cuisine: string;
  categories: string[];
  description: string;
  rating: number;
  ratingCount: number;
  deliveryFeeCents: number;
  serviceFeePct: number;
  minOrderCents: number;
  etaMinMinutes: number;
  etaMaxMinutes: number;
  distanceMiles: number;
  promoText?: string;
  promoPctOff?: number;
  promoEndsAt?: Date | null;
  hours: { open: number; close: number; closed?: boolean }[];
  menu: MenuSpec[];
}

const ALL_DAY = Array.from({ length: 7 }, () => ({ open: 600, close: 1320 }));
const ALWAYS_OPEN = Array.from({ length: 7 }, () => ({ open: 0, close: 1439 }));
const LATE = Array.from({ length: 7 }, () => ({ open: 660, close: 120 }));
const EARLY = Array.from({ length: 7 }, () => ({ open: 420, close: 900 }));
const WEEKDAY = Array.from({ length: 7 }, (_, i) => (i === 0 ? { open: 0, close: 0, closed: true } : { open: 660, close: 1380 }));

const RESTAURANTS: RestaurantSpec[] = [
  {
    slug: "ember-oak-burger-co", name: "Ember & Oak Burger Co.", cuisine: "burgers",
    categories: ["burgers", "american"], description: "Smash burgers, hand-cut fries, and thick shakes.",
    rating: 4.8, ratingCount: 2314, deliveryFeeCents: 199, serviceFeePct: 10, minOrderCents: 1000,
    etaMinMinutes: 15, etaMaxMinutes: 25, distanceMiles: 0.8,
    promoText: "20% off orders $15+", promoPctOff: 20, promoEndsAt: new Date(Date.now() + 3 * 24 * 3600 * 1000),
    hours: ALWAYS_OPEN,
    menu: [
      { category: "Burgers", name: "Classic Smash Burger", description: "Double-smashed patties, American cheese, pickles, house sauce on a toasted brioche bun.", priceCents: 1295, calories: 780, proteinGrams: 42, allergens: ["gluten", "dairy", "egg"], isPopular: true, modifiers: [
        { name: "Size", required: true, options: [{ name: "Single", priceDeltaCents: 0 }, { name: "Double", priceDeltaCents: 250 }, { name: "Triple", priceDeltaCents: 450 }] },
        { name: "Extras", multi: true, options: [{ name: "Bacon", priceDeltaCents: 200 }, { name: "Fried egg", priceDeltaCents: 150 }, { name: "Avocado", priceDeltaCents: 180 }, { name: "Extra cheese", priceDeltaCents: 100 }] },
      ] },
      { category: "Burgers", name: "BBQ Bacon Stack", description: "Smoky BBQ glaze, crispy bacon, onion rings, cheddar.", priceCents: 1595, calories: 940, proteinGrams: 48, allergens: ["gluten", "dairy"], modifiers: [
        { name: "Heat level", options: [{ name: "Mild", priceDeltaCents: 0 }, { name: "Medium", priceDeltaCents: 0 }, { name: "Hot", priceDeltaCents: 0 }] },
      ] },
      { category: "Sides", name: "Hand-Cut Fries", description: "Twice-cooked, sea salt, house ketchup.", priceCents: 495, calories: 420, proteinGrams: 5, allergens: [], isPopular: true },
      { category: "Sides", name: "Onion Rings", description: "Beer-battered, ranch dip.", priceCents: 595, calories: 510, proteinGrams: 6, allergens: ["gluten", "egg"] },
      { category: "Shakes", name: "Vanilla Bean Shake", description: "Small-batch vanilla, whipped cream.", priceCents: 695, calories: 560, proteinGrams: 9, allergens: ["dairy"] },
      { category: "Shakes", name: "Chocolate Malt Shake", description: "Dark chocolate, malt powder, cocoa nib crunch.", priceCents: 745, calories: 620, proteinGrams: 10, allergens: ["dairy", "gluten"] },
    ],
  },
  {
    slug: "casa-verde-mexican", name: "Casa Verde", cuisine: "mexican",
    categories: ["mexican"], description: "Street tacos, burritos, and fresh guacamole made to order.",
    rating: 4.7, ratingCount: 1876, deliveryFeeCents: 149, serviceFeePct: 9, minOrderCents: 800,
    etaMinMinutes: 10, etaMaxMinutes: 20, distanceMiles: 1.2,
    hours: ALL_DAY,
    menu: [
      { category: "Tacos", name: "Al Pastor Tacos (3)", description: "Marinated pork, pineapple, onion, cilantro on corn tortillas.", priceCents: 1195, calories: 540, proteinGrams: 34, allergens: [], isPopular: true, modifiers: [
        { name: "Salsa", required: true, options: [{ name: "Salsa verde", priceDeltaCents: 0 }, { name: "Roja", priceDeltaCents: 0 }, { name: "Macha (spicy)", priceDeltaCents: 0 }] },
        { name: "Add-ons", multi: true, options: [{ name: "Guacamole", priceDeltaCents: 250 }, { name: "Extra tortillas", priceDeltaCents: 100 }] },
      ] },
      { category: "Tacos", name: "Baja Fish Tacos (3)", description: "Crispy battered fish, cabbage slaw, chipotle crema.", priceCents: 1395, calories: 610, proteinGrams: 28, allergens: ["fish", "gluten", "egg"] },
      { category: "Burritos", name: "Mission Burrito", description: "Carne asada, rice, beans, guac, pico, cheese in a grilled wrap.", priceCents: 1495, calories: 920, proteinGrams: 52, allergens: ["gluten", "dairy"], isPopular: true, modifiers: [
        { name: "Protein", required: true, options: [{ name: "Carne asada", priceDeltaCents: 0 }, { name: "Chicken", priceDeltaCents: 0 }, { name: "Veggie", priceDeltaCents: -100 }] },
      ] },
      { category: "Sides", name: "Elote Street Corn", description: "Charred corn, cotija, tajin, lime crema.", priceCents: 645, calories: 380, proteinGrams: 9, allergens: ["dairy", "egg"] },
      { category: "Sides", name: "Chips & Guacamole", description: "House chips, chunky guac, pico de gallo.", priceCents: 895, calories: 640, proteinGrams: 8, allergens: [] },
    ],
  },
  {
    slug: "nonna-rosa-trattoria", name: "Nonna Rosa Trattoria", cuisine: "italian",
    categories: ["italian"], description: "Handmade pasta and wood-fired pizzas from family recipes.",
    rating: 4.9, ratingCount: 3102, deliveryFeeCents: 299, serviceFeePct: 12, minOrderCents: 1500,
    etaMinMinutes: 25, etaMaxMinutes: 40, distanceMiles: 2.1,
    promoText: "Free garlic knots $25+", promoPctOff: 0,
    hours: WEEKDAY,
    menu: [
      { category: "Pasta", name: "Tagliatelle al Ragù", description: "Slow-braised beef and pork ragù, parmigiano.", priceCents: 1895, calories: 820, proteinGrams: 44, allergens: ["gluten", "dairy", "egg"], isPopular: true, modifiers: [
        { name: "Pasta size", required: true, options: [{ name: "Regular", priceDeltaCents: 0 }, { name: "Large", priceDeltaCents: 400 }] },
      ] },
      { category: "Pasta", name: "Cacio e Pepe", description: "Tonarelli, cracked black pepper, pecorino romano.", priceCents: 1695, calories: 740, proteinGrams: 26, allergens: ["gluten", "dairy", "egg"] },
      { category: "Pizza", name: "Margherita Classica", description: "San Marzano tomato, fior di latte, basil, wood-fired crust.", priceCents: 1595, calories: 880, proteinGrams: 32, allergens: ["gluten", "dairy"], isPopular: true, modifiers: [
        { name: "Size", required: true, options: [{ name: "12 inch", priceDeltaCents: 0 }, { name: "16 inch", priceDeltaCents: 500 }] },
        { name: "Toppings", multi: true, options: [{ name: "Prosciutto", priceDeltaCents: 350 }, { name: "Mushrooms", priceDeltaCents: 200 }, { name: "Hot honey", priceDeltaCents: 150 }] },
      ] },
      { category: "Pizza", name: "Diavola", description: "Spicy soppressata, calabrian chili honey, mozzarella.", priceCents: 1795, calories: 960, proteinGrams: 38, allergens: ["gluten", "dairy"] },
      { category: "Starters", name: "Burrata & Heirloom Tomato", description: "Creamy burrata, basil oil, grilled sourdough.", priceCents: 1295, calories: 480, proteinGrams: 16, allergens: ["gluten", "dairy"] },
    ],
  },
  {
    slug: "golden-dragon-kitchen", name: "Golden Dragon Kitchen", cuisine: "chinese",
    categories: ["chinese"], description: "Wok-fired classics, dim sum, and house chili oil.",
    rating: 4.6, ratingCount: 1543, deliveryFeeCents: 99, serviceFeePct: 8, minOrderCents: 1000,
    etaMinMinutes: 15, etaMaxMinutes: 30, distanceMiles: 1.6,
    promoText: "15% off $20+", promoPctOff: 15, promoEndsAt: new Date(Date.now() + 2 * 24 * 3600 * 1000),
    hours: ALL_DAY,
    menu: [
      { category: "Dim Sum", name: "Pork Soup Dumplings (6)", description: "Shanghai-style xiao long bao with rich broth.", priceCents: 995, calories: 420, proteinGrams: 22, allergens: ["gluten", "soy"], isPopular: true },
      { category: "Dim Sum", name: "Shrimp Har Gow (4)", description: "Translucent rice wrappers, whole shrimp, bamboo shoot.", priceCents: 895, calories: 280, proteinGrams: 18, allergens: ["shellfish", "gluten"] },
      { category: "Wok", name: "Kung Pao Chicken", description: "Sichuan peppercorn, peanuts, dried chilies, scallion.", priceCents: 1495, calories: 680, proteinGrams: 46, allergens: ["nuts", "soy", "sesame"], isPopular: true, modifiers: [
        { name: "Spice level", required: true, options: [{ name: "Mild", priceDeltaCents: 0 }, { name: "Medium", priceDeltaCents: 0 }, { name: "Sichuan hot", priceDeltaCents: 0 }] },
      ] },
      { category: "Wok", name: "Dan Dan Noodles", description: "Spicy sesame-peanut sauce, minced pork, bok choy.", priceCents: 1395, calories: 760, proteinGrams: 34, allergens: ["nuts", "sesame", "soy", "gluten"] },
      { category: "Rice", name: "Yangzhou Fried Rice", description: "Shrimp, char siu, egg, peas, scallion.", priceCents: 1295, calories: 640, proteinGrams: 30, allergens: ["egg", "soy", "shellfish"] },
    ],
  },
  {
    slug: "sushi-hana", name: "Sushi Hana", cuisine: "sushi",
    categories: ["sushi", "japanese"], description: "Chef-selected nigiri, maki rolls, and seasonal specials.",
    rating: 4.9, ratingCount: 2871, deliveryFeeCents: 349, serviceFeePct: 12, minOrderCents: 2000,
    etaMinMinutes: 20, etaMaxMinutes: 35, distanceMiles: 2.4,
    hours: WEEKDAY,
    menu: [
      { category: "Nigiri", name: "Salmon Nigiri (2 pc)", description: "Fresh king salmon over seasoned sushi rice.", priceCents: 695, calories: 140, proteinGrams: 12, allergens: ["fish"], isPopular: true },
      { category: "Nigiri", name: "Tuna Nigiri (2 pc)", description: "Ahi tuna, wasabi, nikiri glaze.", priceCents: 795, calories: 150, proteinGrams: 14, allergens: ["fish"] },
      { category: "Maki", name: "Spicy Tuna Roll", description: "Tuna, spicy mayo, tempura crunch, scallion.", priceCents: 1195, calories: 380, proteinGrams: 20, allergens: ["fish", "egg", "soy"], isPopular: true, modifiers: [
        { name: "Roll size", required: true, options: [{ name: "8 pieces", priceDeltaCents: 0 }, { name: "12 pieces", priceDeltaCents: 500 }] },
      ] },
      { category: "Maki", name: "California Roll", description: "Crab, avocado, cucumber, tobiko.", priceCents: 1095, calories: 340, proteinGrams: 14, allergens: ["shellfish", "egg", "soy"] },
      { category: "Sets", name: "Hana Lunch Set", description: "Chef's choice nigiri (8 pc), miso soup, house salad.", priceCents: 2195, calories: 620, proteinGrams: 36, allergens: ["fish", "soy"], isSoldOut: true },
    ],
  },
  {
    slug: "spice-route-indian", name: "Spice Route", cuisine: "indian",
    categories: ["indian"], description: "Regional curries, tandoor breads, and biryanis.",
    rating: 4.7, ratingCount: 1698, deliveryFeeCents: 199, serviceFeePct: 10, minOrderCents: 1200,
    etaMinMinutes: 20, etaMaxMinutes: 35, distanceMiles: 1.9,
    hours: ALL_DAY,
    menu: [
      { category: "Curries", name: "Butter Chicken", description: "Tomato-makhani sauce, cream, kasuri methi.", priceCents: 1695, calories: 720, proteinGrams: 44, allergens: ["dairy"], isPopular: true, modifiers: [
        { name: "Heat", required: true, options: [{ name: "Mild", priceDeltaCents: 0 }, { name: "Medium", priceDeltaCents: 0 }, { name: "Hot", priceDeltaCents: 0 }] },
      ] },
      { category: "Curries", name: "Palak Paneer", description: "Spinach curry, house paneer, ginger.", priceCents: 1495, calories: 520, proteinGrams: 24, allergens: ["dairy"], tags: ["vegetarian"] },
      { category: "Biryani", name: "Hyderabadi Chicken Biryani", description: "Aged basmati, saffron, mirchi ka salan, raita.", priceCents: 1795, calories: 840, proteinGrams: 42, allergens: ["dairy", "egg"], isPopular: true },
      { category: "Breads", name: "Garlic Naan", description: "Tandoor-baked, garlic butter, cilantro.", priceCents: 495, calories: 320, proteinGrams: 8, allergens: ["gluten", "dairy"] },
      { category: "Starters", name: "Vegetable Samosa (2)", description: "Spiced potato-pea filling, tamarind chutney.", priceCents: 695, calories: 360, proteinGrams: 7, allergens: ["gluten"], tags: ["vegan"] },
    ],
  },
  {
    slug: "bangkok-basil-thai", name: "Bangkok Basil", cuisine: "thai",
    categories: ["thai"], description: "Bangkok street-food favorites with house curry pastes.",
    rating: 4.6, ratingCount: 1320, deliveryFeeCents: 149, serviceFeePct: 9, minOrderCents: 1000,
    etaMinMinutes: 15, etaMaxMinutes: 30, distanceMiles: 1.4,
    hours: ALL_DAY,
    menu: [
      { category: "Noodles", name: "Pad Thai", description: "Rice noodles, tamarind, egg, chives, crushed peanut.", priceCents: 1495, calories: 720, proteinGrams: 32, allergens: ["nuts", "egg", "fish"], isPopular: true, modifiers: [
        { name: "Protein", required: true, options: [{ name: "Chicken", priceDeltaCents: 0 }, { name: "Shrimp", priceDeltaCents: 300 }, { name: "Tofu", priceDeltaCents: -100 }] },
      ] },
      { category: "Curries", name: "Green Curry", description: "Thai basil, bamboo shoots, coconut milk.", priceCents: 1595, calories: 640, proteinGrams: 30, allergens: ["fish", "shellfish"], modifiers: [
        { name: "Heat", required: true, options: [{ name: "Thai mild", priceDeltaCents: 0 }, { name: "Thai medium", priceDeltaCents: 0 }, { name: "Thai hot", priceDeltaCents: 0 }] },
      ] },
      { category: "Starters", name: "Crispy Spring Rolls (3)", description: "Vegetable and glass noodle, sweet chili dip.", priceCents: 695, calories: 340, proteinGrams: 6, allergens: ["gluten", "soy"], tags: ["vegan"] },
      { category: "Soups", name: "Tom Yum Goong", description: "Hot and sour prawn soup, lemongrass, galangal.", priceCents: 1295, calories: 280, proteinGrams: 24, allergens: ["shellfish", "fish"] },
    ],
  },
  {
    slug: "olive-and-fig-mediterranean", name: "Olive & Fig", cuisine: "mediterranean",
    categories: ["mediterranean", "healthy"], description: "Wood-grilled kebabs, mezze, and grain bowls.",
    rating: 4.8, ratingCount: 1455, deliveryFeeCents: 249, serviceFeePct: 11, minOrderCents: 1400,
    etaMinMinutes: 20, etaMaxMinutes: 35, distanceMiles: 2.0,
    hours: ALL_DAY,
    menu: [
      { category: "Bowls", name: "Chicken Shawarma Bowl", description: "Saffron rice, chopped salad, garlic toum, pickles.", priceCents: 1595, calories: 680, proteinGrams: 48, allergens: ["egg", "gluten"], isPopular: true },
      { category: "Bowls", name: "Falafel Grain Bowl", description: "Crispy falafel, quinoa, tahini, herb salad.", priceCents: 1395, calories: 590, proteinGrams: 18, allergens: ["sesame", "gluten"], tags: ["vegan"] },
      { category: "Mezze", name: "Hummus & Warm Pita", description: "Whipped hummus, olive oil, paprika, house pita.", priceCents: 895, calories: 440, proteinGrams: 12, allergens: ["sesame", "gluten"], tags: ["vegan"] },
      { category: "Grill", name: "Lamb Kebab Plate", description: "Char-grilled lamb, sumac onions, tzatziki, rice.", priceCents: 1995, calories: 780, proteinGrams: 52, allergens: ["dairy"] },
    ],
  },
  {
    slug: "seoul-smoke-korean", name: "Seoul Smoke BBQ", cuisine: "korean",
    categories: ["korean"], description: "Korean BBQ plates, bibimbap, and crispy fried chicken.",
    rating: 4.7, ratingCount: 1210, deliveryFeeCents: 199, serviceFeePct: 10, minOrderCents: 1500,
    etaMinMinutes: 20, etaMaxMinutes: 35, distanceMiles: 2.2,
    promoText: "10% off BBQ plates", promoPctOff: 10, promoEndsAt: new Date(Date.now() + 5 * 24 * 3600 * 1000),
    hours: LATE,
    menu: [
      { category: "BBQ", name: "Bulgogi Plate", description: "Marinated ribeye, rice, kimchi, banchan trio.", priceCents: 1895, calories: 760, proteinGrams: 46, allergens: ["soy", "sesame"], isPopular: true },
      { category: "BBQ", name: "Galbi Plate", description: "Short rib, pear-soy marinade, ssamjang.", priceCents: 2195, calories: 840, proteinGrams: 50, allergens: ["soy", "sesame"] },
      { category: "Bowls", name: "Dolsot Bibimbap", description: "Sizzling stone bowl, crispy rice, gochujang, fried egg.", priceCents: 1595, calories: 700, proteinGrams: 34, allergens: ["egg", "soy", "sesame"], modifiers: [
        { name: "Protein", required: true, options: [{ name: "Beef", priceDeltaCents: 0 }, { name: "Pork", priceDeltaCents: 0 }, { name: "Tofu", priceDeltaCents: -100 }] },
      ] },
      { category: "Chicken", name: "Gochujang Fried Chicken", description: "Double-fried, sticky gochujang glaze, sesame.", priceCents: 1695, calories: 880, proteinGrams: 44, allergens: ["gluten", "soy", "sesame"], isPopular: true },
    ],
  },
  {
    slug: "slice-house-pizza", name: "Slice House", cuisine: "pizza",
    categories: ["pizza"], description: "NY-style pies by the slice or whole, garlic knots included.",
    rating: 4.5, ratingCount: 2044, deliveryFeeCents: 99, serviceFeePct: 8, minOrderCents: 900,
    etaMinMinutes: 15, etaMaxMinutes: 30, distanceMiles: 1.1,
    promoText: "Buy 2 slices get 1 free", promoPctOff: 0,
    hours: LATE,
    menu: [
      { category: "Pies", name: "NY Cheese Pie", description: "Low-moisture mozzarella, tomato sauce, oregano.", priceCents: 1495, calories: 1120, proteinGrams: 44, allergens: ["gluten", "dairy"], isPopular: true, modifiers: [
        { name: "Size", required: true, options: [{ name: "14 inch", priceDeltaCents: 0 }, { name: "18 inch", priceDeltaCents: 600 }] },
        { name: "Extra toppings", multi: true, options: [{ name: "Pepperoni", priceDeltaCents: 300 }, { name: "Mushrooms", priceDeltaCents: 200 }, { name: "Bell peppers", priceDeltaCents: 150 }, { name: "Red onion", priceDeltaCents: 150 }] },
      ] },
      { category: "Pies", name: "Pepperoni Pie", description: "Cup-and-char pepperoni, hot honey drizzle.", priceCents: 1695, calories: 1240, proteinGrams: 48, allergens: ["gluten", "dairy"] },
      { category: "Sides", name: "Garlic Knots (6)", description: "Buttery garlic knots, marinara dip.", priceCents: 595, calories: 480, proteinGrams: 10, allergens: ["gluten", "dairy"] },
      { category: "Sides", name: "Caesar Salad", description: "Romaine, parmesan, sourdough croutons, caesar dressing.", priceCents: 795, calories: 380, proteinGrams: 12, allergens: ["gluten", "dairy", "egg", "fish"] },
    ],
  },
  {
    slug: "green-garden-salads", name: "Green Garden", cuisine: "healthy",
    categories: ["healthy", "sandwiches"], description: "Chopped salads, grain bowls, and cold-pressed juices.",
    rating: 4.6, ratingCount: 987, deliveryFeeCents: 149, serviceFeePct: 9, minOrderCents: 1000,
    etaMinMinutes: 10, etaMaxMinutes: 20, distanceMiles: 0.9,
    hours: EARLY,
    menu: [
      { category: "Salads", name: "Harvest Kale Salad", description: "Kale, roasted squash, quinoa, maple tahini.", priceCents: 1295, calories: 520, proteinGrams: 16, allergens: ["sesame"], tags: ["vegan"], isPopular: true },
      { category: "Salads", name: "Grilled Chicken Caesar", description: "Charred chicken, romaine, parmesan, sourdough crunch.", priceCents: 1395, calories: 610, proteinGrams: 44, allergens: ["gluten", "dairy", "egg", "fish"] },
      { category: "Bowls", name: "Miso Salmon Bowl", description: "Miso-glazed salmon, brown rice, edamame, pickled ginger.", priceCents: 1695, calories: 640, proteinGrams: 42, allergens: ["fish", "soy", "sesame"] },
      { category: "Juices", name: "Green Glow Juice", description: "Kale, apple, cucumber, lemon, ginger.", priceCents: 695, calories: 140, proteinGrams: 3, allergens: [], tags: ["vegan"] },
    ],
  },
  {
    slug: "sugar-lane-desserts", name: "Sugar Lane", cuisine: "desserts",
    categories: ["desserts", "coffee"], description: "Small-batch cookies, cakes, and gelato pints.",
    rating: 4.8, ratingCount: 1765, deliveryFeeCents: 199, serviceFeePct: 10, minOrderCents: 800,
    etaMinMinutes: 10, etaMaxMinutes: 20, distanceMiles: 1.3,
    hours: ALL_DAY,
    menu: [
      { category: "Cookies", name: "Brown Butter Chocolate Chip", description: "Crisp edges, molten center, flaky salt.", priceCents: 495, calories: 380, proteinGrams: 5, allergens: ["gluten", "dairy", "egg"], isPopular: true },
      { category: "Cookies", name: "Matcha White Chocolate", description: "Ceremonial matcha, creamy white chocolate.", priceCents: 545, calories: 360, proteinGrams: 5, allergens: ["gluten", "dairy", "egg"] },
      { category: "Cakes", name: "Basque Cheesecake Slice", description: "Caramelized top, creamy center, macerated berries.", priceCents: 895, calories: 520, proteinGrams: 9, allergens: ["dairy", "egg", "gluten"], isPopular: true },
      { category: "Gelato", name: "Pistachio Gelato Pint", description: "Sicilian pistachio, roasted kernels.", priceCents: 995, calories: 640, proteinGrams: 12, allergens: ["nuts", "dairy"] },
    ],
  },
  {
    slug: "daily-grind-coffee", name: "Daily Grind Coffee", cuisine: "coffee",
    categories: ["coffee", "desserts"], description: "Espresso drinks, pastries, and breakfast sandwiches.",
    rating: 4.7, ratingCount: 1432, deliveryFeeCents: 99, serviceFeePct: 8, minOrderCents: 600,
    etaMinMinutes: 5, etaMaxMinutes: 15, distanceMiles: 0.6,
    hours: EARLY,
    menu: [
      { category: "Espresso", name: "Oat Milk Latte", description: "Double shot, steamed oat milk, house beans.", priceCents: 595, calories: 160, proteinGrams: 4, allergens: [], isPopular: true, modifiers: [
        { name: "Size", required: true, options: [{ name: "12 oz", priceDeltaCents: 0 }, { name: "16 oz", priceDeltaCents: 100 }, { name: "20 oz", priceDeltaCents: 150 }] },
        { name: "Milk", options: [{ name: "Oat", priceDeltaCents: 0 }, { name: "Whole", priceDeltaCents: 0 }, { name: "Almond", priceDeltaCents: 50 }] },
      ] },
      { category: "Espresso", name: "Cold Brew", description: "18-hour steep, orange twist.", priceCents: 495, calories: 15, proteinGrams: 0, allergens: [] },
      { category: "Bakery", name: "Almond Croissant", description: "Twice-baked, almond frangipane, toasted flakes.", priceCents: 545, calories: 420, proteinGrams: 9, allergens: ["gluten", "dairy", "egg", "nuts"] },
      { category: "Breakfast", name: "Egg & Cheese Sandwich", description: "Folded egg, cheddar, brioche, tomato jam.", priceCents: 795, calories: 480, proteinGrams: 20, allergens: ["gluten", "dairy", "egg"] },
    ],
  },
  {
    slug: "harbor-deli-sandwiches", name: "Harbor Deli", cuisine: "sandwiches",
    categories: ["sandwiches", "american"], description: "Stacked deli sandwiches and house soups.",
    rating: 4.5, ratingCount: 1108, deliveryFeeCents: 149, serviceFeePct: 9, minOrderCents: 900,
    etaMinMinutes: 10, etaMaxMinutes: 20, distanceMiles: 1.0,
    hours: WEEKDAY,
    menu: [
      { category: "Sandwiches", name: "Harbor Club", description: "Turkey, bacon, lettuce, tomato, herb mayo on toasted sourdough.", priceCents: 1395, calories: 780, proteinGrams: 46, allergens: ["gluten", "egg"], isPopular: true, modifiers: [
        { name: "Bread", required: true, options: [{ name: "Sourdough", priceDeltaCents: 0 }, { name: "Whole wheat", priceDeltaCents: 0 }, { name: "Wrap", priceDeltaCents: 0 }] },
      ] },
      { category: "Sandwiches", name: "Italian Sub", description: "Salami, capicola, provolone, giardiniera, red wine vinaigrette.", priceCents: 1495, calories: 840, proteinGrams: 42, allergens: ["gluten", "dairy"] },
      { category: "Soups", name: "Tomato Basil Soup", description: "Roasted tomatoes, basil oil, grilled cheese crouton.", priceCents: 795, calories: 320, proteinGrams: 8, allergens: ["dairy", "gluten"] },
      { category: "Sides", name: "Deli Pickle Plate", description: "House pickles, pickled onions, mustard seeds.", priceCents: 445, calories: 90, proteinGrams: 2, allergens: [], tags: ["vegan"] },
    ],
  },
  {
    slug: "ramen-ya-noodle-bar", name: "Ramen-Ya Noodle Bar", cuisine: "japanese",
    categories: ["japanese"], description: "18-hour tonkotsu and spicy miso ramen, house noodles.",
    rating: 4.8, ratingCount: 1987, deliveryFeeCents: 249, serviceFeePct: 11, minOrderCents: 1300,
    etaMinMinutes: 15, etaMaxMinutes: 30, distanceMiles: 1.7,
    hours: LATE,
    menu: [
      { category: "Ramen", name: "Tonkotsu Ramen", description: "18-hour pork broth, chashu, ajitama egg, black garlic oil.", priceCents: 1695, calories: 820, proteinGrams: 44, allergens: ["gluten", "egg", "soy"], isPopular: true, modifiers: [
        { name: "Richness", options: [{ name: "Regular", priceDeltaCents: 0 }, { name: "Extra rich", priceDeltaCents: 100 }] },
        { name: "Extras", multi: true, options: [{ name: "Extra noodles", priceDeltaCents: 200 }, { name: "Chashu (2 pc)", priceDeltaCents: 350 }, { name: "Ajitama egg", priceDeltaCents: 150 }] },
      ] },
      { category: "Ramen", name: "Spicy Miso Ramen", description: "Miso broth, chili crisp, corn, butter, ground pork.", priceCents: 1595, calories: 760, proteinGrams: 38, allergens: ["gluten", "egg", "soy", "dairy"] },
      { category: "Sides", name: "Pork Gyoza (6)", description: "Pan-seared, crispy skirt, ponzu dip.", priceCents: 795, calories: 420, proteinGrams: 18, allergens: ["gluten", "soy"] },
      { category: "Sides", name: "Cucumber Sunomono", description: "Pickled cucumber, wakame, sesame.", priceCents: 495, calories: 120, proteinGrams: 3, allergens: ["sesame", "soy"], tags: ["vegan"] },
    ],
  },
  {
    slug: "taco-loco-street", name: "Taco Loco Street", cuisine: "mexican",
    categories: ["mexican"], description: "Late-night street tacos and agua frescas.",
    rating: 4.4, ratingCount: 876, deliveryFeeCents: 79, serviceFeePct: 8, minOrderCents: 700,
    etaMinMinutes: 10, etaMaxMinutes: 20, distanceMiles: 0.7,
    promoText: "Taco Tuesday: 25% off tacos", promoPctOff: 25, promoEndsAt: new Date(Date.now() + 1 * 24 * 3600 * 1000),
    hours: LATE,
    menu: [
      { category: "Tacos", name: "Carnitas Tacos (3)", description: "Slow-cooked pork, onion, cilantro, salsa roja.", priceCents: 995, calories: 560, proteinGrams: 36, allergens: [], isPopular: true },
      { category: "Tacos", name: "Mushroom Tacos (3)", description: "Adobo mushrooms, avocado crema, cotija.", priceCents: 895, calories: 480, proteinGrams: 14, allergens: ["dairy"], tags: ["vegetarian"] },
      { category: "Drinks", name: "Horchata", description: "Rice milk, cinnamon, vanilla.", priceCents: 395, calories: 180, proteinGrams: 3, allergens: ["dairy"] },
      { category: "Drinks", name: "Jamaica Agua Fresca", description: "Hibiscus, lime, cane sugar.", priceCents: 345, calories: 110, proteinGrams: 0, allergens: [], tags: ["vegan"] },
    ],
  },
];

async function upsert(model: mongoose.Model<Record<string, unknown>>, seedKey: string, doc: Record<string, unknown>) {
  await model.updateOne({ seedKey } as never, { $setOnInsert: { ...doc, seedKey } } as never, { upsert: true });
}

async function findBySeedKey<T>(model: mongoose.Model<T>, seedKey: string) {
  return model.findOne({ seedKey } as never).lean() as Promise<T & { _id: mongoose.Types.ObjectId } | null>;
}

async function main() {
  await connectDB();
  const name = dbName();
  if (!name.endsWith("_ref") || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to seed unexpected database: ${name}`);
  }
  console.log(`Seeding Dashbite into ${name} (idempotent, seedKey upserts)...`);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // --- Users ---
  const customerDoc = {
    email: "demo@dashbite.test", passwordHash, name: "Demo Customer", phone: "415-555-0101",
    role: "customer", dietaryPrefs: ["vegetarian"], allergenAvoid: ["nuts"],
    passActive: true, passSince: new Date(Date.now() - 20 * 24 * 3600 * 1000), passSavingsCents: 1194,
  };
  await upsert(User as never, "user:demo-customer", customerDoc);
  const customer = await findBySeedKey(User as never, "user:demo-customer");

  const partnerDoc = {
    email: "partner@dashbite.test", passwordHash, name: "Demo Partner", phone: "415-555-0102", role: "partner",
  };
  await upsert(User as never, "user:demo-partner", partnerDoc);
  const partner = await findBySeedKey(User as never, "user:demo-partner");

  const dasherDoc = {
    email: "dasher@dashbite.test", passwordHash, name: "Demo Dasher", phone: "415-555-0103", role: "dasher",
    vehicle: "Bike", dasherRating: 4.9, dasherRatingCount: 312, deliveriesCompleted: 312, earningsCents: 140400,
  };
  await upsert(User as never, "user:demo-dasher", dasherDoc);
  const dasher = await findBySeedKey(User as never, "user:demo-dasher");

  // Extra fictional users for a lived-in world
  const extraUsers = [
    { seedKey: "user:maya", email: "maya@example.test", name: "Maya Chen", role: "customer" },
    { seedKey: "user:leo", email: "leo@example.test", name: "Leo Park", role: "customer" },
    { seedKey: "user:priya", email: "priya@example.test", name: "Priya Nair", role: "customer" },
    { seedKey: "user:sam", email: "sam@example.test", name: "Sam Ortiz", role: "dasher", vehicle: "Scooter", dasherRating: 4.8, dasherRatingCount: 204, deliveriesCompleted: 204, earningsCents: 91800 },
    { seedKey: "user:zoe", email: "zoe@example.test", name: "Zoe Alvarez", role: "dasher", vehicle: "Car", dasherRating: 5.0, dasherRatingCount: 98, deliveriesCompleted: 98, earningsCents: 44100 },
  ];
  for (const u of extraUsers) {
    const { seedKey, ...rest } = u;
    await upsert(User as never, seedKey, { passwordHash, phone: "415-555-01" + Math.floor(rand() * 90 + 10), ...rest });
  }

  // --- Addresses for demo customer ---
  const addresses = [
    { seedKey: "addr:home", userId: customer!._id, label: "Home", street: "123 Valencia St", apt: "Apt 4B", city: "San Francisco", state: "CA", zip: "94110", instructions: "Leave at door, ring bell", isDefault: true },
    { seedKey: "addr:work", userId: customer!._id, label: "Work", street: "535 Mission St", apt: "Floor 12", city: "San Francisco", state: "CA", zip: "94105", instructions: "Front desk will call", isDefault: false },
    { seedKey: "addr:partner-home", userId: customer!._id, label: "Partner's place", street: "88 King St", apt: "", city: "San Francisco", state: "CA", zip: "94107", instructions: "", isDefault: false },
  ];
  for (const a of addresses) await upsert(Address as never, a.seedKey, a);

  // --- Restaurants + menus ---
  const restaurantIds = new Map<string, mongoose.Types.ObjectId>();
  const itemIds = new Map<string, mongoose.Types.ObjectId>();
  let menuCount = 0;
  for (let i = 0; i < RESTAURANTS.length; i++) {
    const spec = RESTAURANTS[i];
    const ownerId = spec.slug === "ember-oak-burger-co" ? partner!._id : partner!._id;
    const doc = {
      slug: spec.slug, name: spec.name, ownerId, cuisine: spec.cuisine, categories: spec.categories,
      description: spec.description, addressLine: `${100 + i * 17} ${pick(["Valencia St", "Mission St", "Hayes St", "Divisadero St", "Folsom St"])}`,
      rating: spec.rating, ratingCount: spec.ratingCount, deliveryFeeCents: spec.deliveryFeeCents,
      serviceFeePct: spec.serviceFeePct, minOrderCents: spec.minOrderCents,
      etaMinMinutes: spec.etaMinMinutes, etaMaxMinutes: spec.etaMaxMinutes, distanceMiles: spec.distanceMiles,
      gradient: GRADIENTS[i % GRADIENTS.length], promoText: spec.promoText ?? "", promoPctOff: spec.promoPctOff ?? 0,
      promoEndsAt: spec.promoEndsAt ?? null, hours: spec.hours, isActive: true,
    };
    await upsert(Restaurant as never, `restaurant:${spec.slug}`, doc);
    const r = await findBySeedKey(Restaurant as never, `restaurant:${spec.slug}`);
    restaurantIds.set(spec.slug, r!._id);
    for (let j = 0; j < spec.menu.length; j++) {
      const m = spec.menu[j];
      const seedKey = `menu:${spec.slug}:${m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      await upsert(MenuItem as never, seedKey, {
        restaurantId: r!._id, category: m.category, name: m.name, description: m.description,
        priceCents: m.priceCents, gradient: GRADIENTS[(i + j) % GRADIENTS.length],
        isSoldOut: m.isSoldOut ?? false, isPopular: m.isPopular ?? false,
        calories: m.calories ?? 0, proteinGrams: m.proteinGrams ?? 0,
        allergens: m.allergens ?? [], tags: m.tags ?? [], modifiers: m.modifiers ?? [], sortOrder: j,
      });
      const item = await findBySeedKey(MenuItem as never, seedKey);
      itemIds.set(seedKey, item!._id);
      menuCount++;
    }
  }

  // --- Favorites for demo customer (collections + favorite dishes, issue #11) ---
  // Migration for DBs seeded before collections existed: drop the legacy
  // {userId, restaurantId} unique index (replaced by partial per-collection
  // indexes) and backfill collection/menuItemId on existing docs. Idempotent.
  await Favorite.collection.dropIndex("userId_1_restaurantId_1").catch(() => undefined);
  await Favorite.updateMany(
    { collection: { $exists: false } },
    { $set: { collection: "Favorites", menuItemId: null } },
  );
  await Favorite.createIndexes();
  // Legacy flat favorites land in the default "Favorites" collection.
  for (const slug of ["ember-oak-burger-co", "nonna-rosa-trattoria", "sushi-hana"]) {
    await Favorite.updateOne(
      { userId: customer!._id, restaurantId: restaurantIds.get(slug), collection: "Favorites" },
      { $setOnInsert: { userId: customer!._id, restaurantId: restaurantIds.get(slug), menuItemId: null, collection: "Favorites" } },
      { upsert: true },
    );
  }
  // Named collections: "Weeknight go-tos" (restaurants) + "Date night" (dishes).
  for (const name of ["Weeknight go-tos", "Date night"]) {
    await FavoriteCollection.updateOne(
      { userId: customer!._id, name },
      { $setOnInsert: { userId: customer!._id, name } },
      { upsert: true },
    );
  }
  const favCollections: { slug: string; collection: string }[] = [
    { slug: "casa-verde-mexican", collection: "Weeknight go-tos" },
    { slug: "golden-dragon-kitchen", collection: "Weeknight go-tos" },
  ];
  for (const f of favCollections) {
    await Favorite.updateOne(
      { userId: customer!._id, restaurantId: restaurantIds.get(f.slug), collection: f.collection },
      { $setOnInsert: { userId: customer!._id, restaurantId: restaurantIds.get(f.slug), menuItemId: null, collection: f.collection } },
      { upsert: true },
    );
  }
  const favDishes: { slug: string; item: string; collection: string }[] = [
    { slug: "ember-oak-burger-co", item: "Classic Smash Burger", collection: "Date night" },
    { slug: "nonna-rosa-trattoria", item: "Margherita Classica", collection: "Date night" },
    { slug: "sushi-hana", item: "Spicy Tuna Roll", collection: "Favorites" },
  ];
  for (const f of favDishes) {
    const key = `menu:${f.slug}:${f.item.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    await Favorite.updateOne(
      { userId: customer!._id, menuItemId: itemIds.get(key), collection: f.collection },
      { $setOnInsert: { userId: customer!._id, menuItemId: itemIds.get(key), restaurantId: null, collection: f.collection } },
      { upsert: true },
    );
  }

  // --- Past orders (delivered, rated) + one active order for tracking demo ---
  const now = Date.now();
  const day = 24 * 3600 * 1000;
  async function seedOrder(seedKey: string, slug: string, itemNames: string[], opts: {
    daysAgo: number; status: string; tipCents?: number; rating?: number; dasherRatingGiven?: number; scheduledFor?: Date | null;
  }) {
    const existing = await findBySeedKey(Order as never, seedKey);
    if (existing) return existing;
    const rest = RESTAURANTS.find((r) => r.slug === slug)!;
    const lines = itemNames.map((n) => {
      const key = `menu:${slug}:${n.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      const spec = rest.menu.find((m) => m.name === n)!;
      return { menuItemId: itemIds.get(key), name: spec.name, unitPriceCents: spec.priceCents, quantity: 1, options: [], specialInstructions: "", addedBy: "" };
    });
    const subtotal = lines.reduce((a, l) => a + l.unitPriceCents * l.quantity, 0);
    const promoDiscount = rest.promoPctOff ? Math.round((subtotal * rest.promoPctOff) / 100) : 0;
    const deliveryFee = 0; // demo customer has Dashbite Pass
    const serviceFee = Math.round(((subtotal - promoDiscount) * rest.serviceFeePct) / 100);
    const tax = Math.round(((subtotal - promoDiscount) * 8) / 100);
    const tip = opts.tipCents ?? 400;
    const total = subtotal - promoDiscount + deliveryFee + serviceFee + tax + tip;
    const created = new Date(now - opts.daysAgo * day);
    const seq = await nextSeq("order");
    const history = [
      { status: "confirmed", at: created },
      { status: "preparing", at: new Date(created.getTime() + 5 * 60 * 1000) },
      { status: "ready", at: new Date(created.getTime() + 15 * 60 * 1000) },
      { status: "picked_up", at: new Date(created.getTime() + 18 * 60 * 1000) },
      { status: "on_the_way", at: new Date(created.getTime() + 22 * 60 * 1000) },
    ];
    if (opts.status === "delivered") history.push({ status: "delivered", at: new Date(created.getTime() + 35 * 60 * 1000) });
    await Order.updateOne(
      { seedKey },
      {
        $setOnInsert: {
          seedKey, seq, userId: customer!._id, restaurantId: restaurantIds.get(slug), restaurantName: rest.name,
          dasherId: dasher!._id, dasherName: "Demo Dasher", dasherVehicle: "Bike", dasherRating: 4.9,
          lines, subtotalCents: subtotal, deliveryFeeCents: deliveryFee, serviceFeeCents: serviceFee,
          promoDiscountCents: promoDiscount, tipCents: tip, taxCents: tax, totalCents: total,
          deliveryFeeSavedCents: rest.deliveryFeeCents,
          status: opts.status, statusHistory: history, statusChangedAt: history[history.length - 1].at,
          addressSnapshot: { label: "Home", street: "123 Valencia St", apt: "Apt 4B", city: "San Francisco", state: "CA", zip: "94110" },
          paymentLast4: "4242", paymentTxId: `sim_seed_${seq}`, specialInstructions: "",
          scheduledFor: opts.scheduledFor ?? null, groupId: null, groupMembers: [],
          restaurantRating: opts.rating ?? 0, dasherRatingGiven: opts.dasherRatingGiven ?? 0,
          ratedAt: opts.rating ? new Date(created.getTime() + 40 * 60 * 1000) : null,
          cancelReason: "", etaMinutes: rest.etaMaxMinutes,
        },
      },
      { upsert: true },
    );
    return findBySeedKey(Order as never, seedKey);
  }

  await seedOrder("order:past-1", "ember-oak-burger-co", ["Classic Smash Burger", "Hand-Cut Fries"], { daysAgo: 2, status: "delivered", rating: 5, dasherRatingGiven: 5 });
  await seedOrder("order:past-2", "casa-verde-mexican", ["Mission Burrito", "Chips & Guacamole"], { daysAgo: 5, status: "delivered", rating: 4, dasherRatingGiven: 5 });
  await seedOrder("order:past-3", "nonna-rosa-trattoria", ["Margherita Classica"], { daysAgo: 9, status: "delivered", rating: 5, dasherRatingGiven: 4 });
  await seedOrder("order:past-4", "sushi-hana", ["Spicy Tuna Roll", "Salmon Nigiri (2 pc)"], { daysAgo: 14, status: "delivered", rating: 5, dasherRatingGiven: 5 });
  const active = await seedOrder("order:active-1", "golden-dragon-kitchen", ["Kung Pao Chicken", "Pork Soup Dumplings (6)"], { daysAgo: 0, status: "preparing" });
  await seedOrder("order:scheduled-1", "spice-route-indian", ["Butter Chicken", "Garlic Naan"], { daysAgo: 0, status: "scheduled", scheduledFor: new Date(now + 2 * 3600 * 1000) });

  // --- Notifications for demo customer ---
  const notifs = [
    { seedKey: "notif:1", userId: customer!._id, type: "order.delivered", title: "Delivered", body: "Ember & Oak Burger Co. · Order delivered", link: "/orders", isRead: true },
    { seedKey: "notif:2", userId: customer!._id, type: "order.preparing", title: "Preparing your food", body: "Golden Dragon Kitchen · Order in progress", link: active ? `/orders/${active._id}` : "/orders", isRead: false },
    { seedKey: "notif:3", userId: customer!._id, type: "promo", title: "20% off at Ember & Oak", body: "20% off orders $15+ for a limited time", link: "/restaurants/ember-oak-burger-co", isRead: false },
  ];
  for (const n of notifs) await upsert(Notification as never, n.seedKey, n);

  // --- Open group order hosted by demo customer ---
  await upsert(GroupOrder as never, "group:demo", {
    code: "TEAM42", hostId: customer!._id, hostName: "Demo Customer",
    restaurantId: restaurantIds.get("ember-oak-burger-co"), restaurantName: "Ember & Oak Burger Co.",
    status: "open", members: [{ userId: customer!._id, name: "Demo Customer", joinedAt: new Date(now - 10 * 60 * 1000) }],
    deadlineMinutes: 15,
  });

  // --- Counts ---
  const [users, rests, items, addrs, favs, orders, notifCount, groups] = await Promise.all([
    User.countDocuments(), Restaurant.countDocuments(), MenuItem.countDocuments(),
    Address.countDocuments(), Favorite.countDocuments(), Order.countDocuments(),
    Notification.countDocuments(), GroupOrder.countDocuments(),
  ]);
  console.log("Seed complete:");
  console.log(`  users:        ${users}`);
  console.log(`  restaurants:  ${rests}`);
  console.log(`  menu items:   ${items}`);
  console.log(`  addresses:    ${addrs}`);
  console.log(`  favorites:    ${favs}`);
  console.log(`  orders:       ${orders}`);
  console.log(`  notifications:${notifCount}`);
  console.log(`  group orders: ${groups}`);
  console.log(`Demo accounts (password ${DEMO_PASSWORD}):`);
  console.log("  customer: demo@dashbite.test");
  console.log("  partner:  partner@dashbite.test (owns Ember & Oak Burger Co.)");
  console.log("  dasher:   dasher@dashbite.test");
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error("Seed failed:", e);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
