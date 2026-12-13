/**
 * HTTP smoke matrix for Dashbite. Manual cookie jar, asserts status + shape.
 * Run against the production build: BASE_URL=http://127.0.0.1:4014 npm run smoke
 */
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4014";
let passed = 0;

function jar() {
  const cookies = new Map();
  return {
    async fetch(path, init = {}) {
      const cookieHeader = [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
      const res = await fetch(BASE + path, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
          ...(init.headers ?? {}),
        },
      });
      const setCookie = res.headers.get("set-cookie");
      if (setCookie) {
        for (const part of setCookie.split(/,(?=\s*[^;]+=)/)) {
          const [pair] = part.split(";");
          const eq = pair.indexOf("=");
          if (eq > 0) {
            const name = pair.slice(0, eq).trim();
            const value = pair.slice(eq + 1).trim();
            if (value) cookies.set(name, value);
            else cookies.delete(name);
          }
        }
      }
      let body = null;
      try { body = await res.json(); } catch { /* empty */ }
      return { status: res.status, body, headers: res.headers };
    },
    set(name, value) { cookies.set(name, value); },
    get(name) { return cookies.get(name); },
  };
}

function check(label, cond, detail = "") {
  if (!cond) {
    console.error(`FAIL: ${label} ${detail}`);
    process.exit(1);
  }
  passed++;
  console.log(`ok ${passed} - ${label}`);
}

function assertNoLeak(label, body) {
  const s = JSON.stringify(body ?? {});
  check(`${label}: no passwordHash/secret leakage`, !/passwordHash|JWT_SECRET|MONGODB_URI/.test(s));
}

const post = (payload) => ({ method: "POST", body: JSON.stringify(payload) });
const patch = (payload) => ({ method: "PATCH", body: JSON.stringify(payload) });

async function main() {
  // Health
  const anon = jar();
  let r = await anon.fetch("/api/health");
  check("health 200", r.status === 200 && r.body?.data?.status === "ok", `got ${r.status}`);

  // /me unauthenticated -> 200 {user:null}
  r = await anon.fetch("/api/auth/me");
  check("me anon 200 user null", r.status === 200 && r.body?.data?.user === null, `got ${r.status}`);

  // Tampered token -> me returns null (never 401 on /me), protected route 401
  const tampered = jar();
  tampered.set("dashbite_session", "tampered.token.value");
  r = await tampered.fetch("/api/auth/me");
  check("me tampered token -> user null", r.status === 200 && r.body?.data?.user === null);
  r = await tampered.fetch("/api/cart");
  check("cart tampered token 401", r.status === 401, `got ${r.status}`);

  // Register validation failures
  r = await anon.fetch("/api/auth/register", post({ email: "bad", password: "short", name: "X" }));
  check("register weak/invalid 400", r.status === 400, `got ${r.status}`);
  check("error envelope shape", r.body?.ok === false && typeof r.body?.error?.code === "string" && typeof r.body?.error?.message === "string");

  // Register fresh customer
  const email = `smoke-${Date.now()}@dashbite.test`;
  const cust = jar();
  r = await cust.fetch("/api/auth/register", post({ email, password: "Smoke1234!", name: "Smoke Tester" }));
  check("register 201", r.status === 201, `got ${r.status} ${JSON.stringify(r.body)}`);
  check("register sets httpOnly cookie", (r.headers.get("set-cookie") ?? "").includes("HttpOnly"));
  assertNoLeak("register", r.body);
  const userId = r.body.data.user._id;

  // Duplicate email 409
  r = await anon.fetch("/api/auth/register", post({ email, password: "Smoke1234!", name: "Dup" }));
  check("duplicate email 409", r.status === 409, `got ${r.status}`);

  // Wrong password 401
  r = await anon.fetch("/api/auth/login", post({ email, password: "WrongPass1!" }));
  check("wrong password 401", r.status === 401, `got ${r.status}`);

  // Login demo customer
  const demo = jar();
  r = await demo.fetch("/api/auth/login", post({ email: "demo@dashbite.test", password: "Demo1234!" }));
  check("demo login 200", r.status === 200 && r.body?.data?.user?.email === "demo@dashbite.test", `got ${r.status}`);
  assertNoLeak("demo login", r.body);

  // Browse restaurants (public)
  r = await anon.fetch("/api/restaurants?limit=5");
  check("browse restaurants 200", r.status === 200 && Array.isArray(r.body.data) && r.body.data.length > 0);
  check("browse meta present", r.body.meta && typeof r.body.meta.total === "number");
  const firstRest = r.body.data[0];

  // Pagination clamp: limit=9999 must clamp, not error
  r = await anon.fetch("/api/restaurants?limit=9999&page=1");
  check("limit clamp ok", r.status === 200 && r.body.meta.limit <= 100, `limit=${r.body?.meta?.limit}`);

  // Cuisine filter
  r = await anon.fetch("/api/restaurants?cuisine=mexican");
  check("cuisine filter", r.status === 200 && r.body.data.every((x) => x.cuisine === "mexican"));

  // Search: hit, miss, regex-escape safety
  r = await anon.fetch("/api/search?q=burger");
  check("search hit", r.status === 200 && (r.body.data.restaurants.length + r.body.data.dishes.length) > 0);
  r = await anon.fetch("/api/search?q=zzqqxxnomatch");
  check("search miss empty", r.status === 200 && r.body.data.restaurants.length === 0 && r.body.data.dishes.length === 0);
  r = await anon.fetch("/api/search?q=" + encodeURIComponent(".*"));
  check("search regex-escape safe", r.status === 200 && r.body.data.restaurants.length === 0, `got ${r.status}`);

  // Restaurant detail + menu
  r = await anon.fetch("/api/restaurants/ember-oak-burger-co");
  check("restaurant detail 200", r.status === 200 && r.body.data.restaurant.slug === "ember-oak-burger-co");
  const restId = r.body.data.restaurant._id;
  const items = r.body.data.items;
  check("menu items present", items.length >= 4);
  const burger = items.find((i) => i.name.includes("Smash"));
  check("smash burger found", Boolean(burger));
  const soldOutRest = await anon.fetch("/api/restaurants/sushi-hana");
  const soldOutItem = soldOutRest.body.data.items.find((i) => i.isSoldOut);
  check("sold-out item seeded", Boolean(soldOutItem));

  // Addresses CRUD (demo customer)
  r = await demo.fetch("/api/addresses");
  check("list addresses", r.status === 200 && r.body.data.length >= 3);
  const homeAddr = r.body.data.find((a) => a.isDefault) ?? r.body.data[0];
  r = await demo.fetch("/api/addresses", post({ label: "Smoke Addr", street: "1 Smoke Way", city: "San Francisco", state: "CA", zip: "94110" }));
  check("create address 201", r.status === 201, `got ${r.status}`);
  const smokeAddrId = r.body.data._id;
  r = await demo.fetch(`/api/addresses/${smokeAddrId}`, patch({ label: "Smoke Addr 2" }));
  check("patch address 200", r.status === 200 && r.body.data.label === "Smoke Addr 2");
  r = await demo.fetch(`/api/addresses/${smokeAddrId}`, patch({}));
  check("empty patch 400", r.status === 400, `got ${r.status}`);
  r = await demo.fetch(`/api/addresses/${smokeAddrId}`, { method: "DELETE" });
  check("delete address 200", r.status === 200);
  // Ownership hiding: other user's address id -> 404
  r = await cust.fetch(`/api/addresses/${homeAddr._id}`, patch({ label: "Hijack" }));
  check("foreign address 404 (ownership hiding)", r.status === 404, `got ${r.status}`);

  // Cart: add with modifiers (server recomputes price)
  r = await demo.fetch("/api/cart", { method: "DELETE" });
  check("clear cart", r.status === 200);
  r = await demo.fetch("/api/cart", post({
    restaurantId: restId, menuItemId: burger._id, quantity: 2,
    options: [
      { groupName: "Size", optionName: "Double", priceDeltaCents: 250 },
      { groupName: "Extras", optionName: "Bacon", priceDeltaCents: 200 },
    ],
    specialInstructions: "Extra crispy", replaceCart: false,
  }));
  check("add to cart 201", r.status === 201, `got ${r.status} ${JSON.stringify(r.body)}`);
  const line = r.body.data.lines[0];
  check("server-side unit price recomputed", line.unitPriceCents === burger.priceCents + 450, `unit=${line.unitPriceCents} expected ${burger.priceCents + 450}`);
  check("cart subtotal", r.body.data.subtotalCents === line.unitPriceCents * 2);

  // Required modifier missing -> 400
  r = await demo.fetch("/api/cart", post({ restaurantId: restId, menuItemId: burger._id, quantity: 1, options: [], replaceCart: false }));
  check("missing required modifier 400", r.status === 400, `got ${r.status}`);

  // Cross-restaurant without replace -> 409
  const casa = await anon.fetch("/api/restaurants/casa-verde-mexican");
  const taco = casa.body.data.items.find((i) => i.name.includes("Al Pastor"));
  r = await demo.fetch("/api/cart", post({
    restaurantId: casa.body.data.restaurant._id, menuItemId: taco._id, quantity: 1,
    options: [{ groupName: "Salsa", optionName: "Roja", priceDeltaCents: 0 }], replaceCart: false,
  }));
  check("cross-restaurant cart 409", r.status === 409, `got ${r.status}`);

  // Sold-out item -> 409
  r = await demo.fetch("/api/cart", post({
    restaurantId: soldOutRest.body.data.restaurant._id, menuItemId: soldOutItem._id, quantity: 1, options: [], replaceCart: true,
  }));
  check("sold-out add 409", r.status === 409, `got ${r.status}`);

  // Restore burger cart for checkout
  r = await demo.fetch("/api/cart", post({
    restaurantId: restId, menuItemId: burger._id, quantity: 2,
    options: [{ groupName: "Size", optionName: "Double", priceDeltaCents: 250 }],
    replaceCart: true,
  }));
  check("restore cart", r.status === 201);

  // Declined test card -> 402, cart intact
  r = await demo.fetch("/api/orders", post({
    addressId: homeAddr._id, tipCents: 500, cardNumber: "4000 0000 0000 0002", expiry: "12/28", cvc: "123",
  }));
  check("declined card 402", r.status === 402, `got ${r.status} ${JSON.stringify(r.body)}`);
  r = await demo.fetch("/api/cart");
  check("cart intact after decline", r.body.data.lines.length > 0);

  // Approved checkout -> 201 order confirmed
  r = await demo.fetch("/api/orders", post({
    addressId: homeAddr._id, tipCents: 500, cardNumber: "4242 4242 4242 4242", expiry: "12/28", cvc: "123",
  }));
  check("checkout 201", r.status === 201, `got ${r.status} ${JSON.stringify(r.body)}`);
  const order = r.body.data;
  check("order confirmed", order.status === "confirmed");
  check("order totals server-side", order.totalCents === order.subtotalCents - order.promoDiscountCents + order.deliveryFeeCents + order.serviceFeeCents + order.taxCents + order.tipCents, `total=${order.totalCents}`);
  check("pass waives delivery fee", order.deliveryFeeCents === 0 && order.deliveryFeeSavedCents > 0);
  const orderId = order._id;

  // Rate before delivery -> 409
  r = await demo.fetch(`/api/orders/${orderId}/rating`, post({ restaurantRating: 5 }));
  check("rate before delivery 409", r.status === 409, `got ${r.status}`);

  // Partner accepts -> preparing -> ready
  const partner = jar();
  r = await partner.fetch("/api/auth/login", post({ email: "partner@dashbite.test", password: "Demo1234!" }));
  check("partner login 200", r.status === 200);
  r = await partner.fetch("/api/partner/orders");
  check("partner orders list", r.status === 200 && r.body.data.orders.some((o) => o._id === orderId), `got ${r.status}`);
  r = await partner.fetch(`/api/partner/orders/${orderId}/status`, post({ status: "preparing" }));
  check("partner accept -> preparing", r.status === 200 && r.body.data.status === "preparing", `got ${r.status} ${JSON.stringify(r.body)}`);
  r = await partner.fetch(`/api/partner/orders/${orderId}/status`, post({ status: "ready" }));
  check("partner ready", r.status === 200 && r.body.data.status === "ready", `got ${r.status}`);

  // Customer sees progression; cancel after ready -> 409
  r = await demo.fetch(`/api/orders/${orderId}`);
  check("customer sees ready", r.status === 200 && r.body.data.status === "ready", `status=${r.body?.data?.status}`);
  r = await demo.fetch(`/api/orders/${orderId}/cancel`, post({ reason: "smoke" }));
  check("cancel after ready 409", r.status === 409, `got ${r.status}`);

  // Wait for simulated progression to delivered (ready 15s + picked_up 25s + on_the_way 40s)
  console.log("waiting for simulated delivery progression (~85s)...");
  let finalStatus = null;
  for (let i = 0; i < 40; i++) {
    await new Promise((res) => setTimeout(res, 3000));
    r = await demo.fetch(`/api/orders/${orderId}`);
    finalStatus = r.body.data.status;
    if (finalStatus === "delivered") break;
  }
  check("order progressed to delivered", finalStatus === "delivered", `final=${finalStatus}`);
  check("dasher assigned", Boolean(r.body.data.dasherName), `dasher=${r.body.data.dasherName}`);

  // Rate after delivery
  r = await demo.fetch(`/api/orders/${orderId}/rating`, post({ restaurantRating: 5, dasherRating: 5 }));
  check("rate after delivery 200", r.status === 200 && r.body.data.restaurantRating === 5, `got ${r.status}`);

  // Reorder -> cart refilled
  r = await demo.fetch(`/api/orders/${orderId}/reorder`, { method: "POST" });
  check("reorder 200", r.status === 200 && r.body.data.added >= 1, `got ${r.status} ${JSON.stringify(r.body?.data)}`);
  r = await demo.fetch("/api/cart");
  check("cart refilled by reorder", r.body.data.lines.length > 0 && String(r.body.data.restaurantId) === restId);

  // Favorites toggle on/off (seeded favorite may already be on — normalize first)
  r = await demo.fetch("/api/favorites");
  const seededFav = r.body.data.some((x) => x._id === restId);
  if (seededFav) await demo.fetch("/api/favorites", post({ restaurantId: restId }));
  r = await demo.fetch("/api/favorites", post({ restaurantId: restId }));
  check("favorite toggle on", r.status === 200 && r.body.data.isFavorite === true, `got ${r.status}`);
  r = await demo.fetch("/api/favorites", post({ restaurantId: restId }));
  check("favorite toggle off", r.status === 200 && r.body.data.isFavorite === false);
  r = await demo.fetch("/api/favorites", post({ restaurantId: restId }));
  check("favorite toggle on again", r.body.data.isFavorite === true);
  r = await demo.fetch("/api/favorites");
  check("favorites list contains restaurant", r.body.data.some((x) => x._id === restId));

  // Scheduled order (creative): +2h slot
  const slot = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
  r = await demo.fetch("/api/orders", post({
    addressId: homeAddr._id, tipCents: 300, cardNumber: "4242 4242 4242 4242", expiry: "12/28", cvc: "123", scheduledFor: slot,
  }));
  check("scheduled order 201", r.status === 201 && r.body.data.status === "scheduled", `got ${r.status} ${JSON.stringify(r.body)}`);
  const schedId = r.body.data._id;
  r = await demo.fetch(`/api/orders/${schedId}/cancel`, post({ reason: "smoke cleanup" }));
  check("cancel scheduled order", r.status === 200 && r.body.data.status === "cancelled");

  // Group order (creative): seeded TEAM42 open; join + view
  r = await demo.fetch("/api/groups/TEAM42");
  check("group view 200", r.status === 200 && r.body.data.code === "TEAM42" && r.body.data.status === "open", `got ${r.status}`);
  r = await cust.fetch("/api/groups/join", post({ code: "TEAM42" }));
  check("group join 200", r.status === 200 && r.body.data.members.some((m) => m.name === "Smoke Tester"), `got ${r.status} ${JSON.stringify(r.body)}`);
  r = await cust.fetch("/api/groups/join", post({ code: "NOPE99" }));
  check("join unknown group 404", r.status === 404, `got ${r.status}`);

  // Dasher view
  const dasher = jar();
  r = await dasher.fetch("/api/auth/login", post({ email: "dasher@dashbite.test", password: "Demo1234!" }));
  check("dasher login 200", r.status === 200);
  r = await dasher.fetch("/api/dasher/stats");
  check("dasher stats", r.status === 200 && r.body.data.deliveriesCompleted >= 1, `got ${r.status}`);
  r = await dasher.fetch("/api/dasher/orders");
  check("dasher orders list", r.status === 200 && Array.isArray(r.body.data));
  r = await cust.fetch("/api/dasher/stats");
  check("customer forbidden from dasher stats", r.status === 401 || r.status === 403, `got ${r.status}`);

  // Partner menu CRUD
  r = await partner.fetch("/api/partner/menu");
  check("partner menu list", r.status === 200 && r.body.data.items.length >= 4);
  r = await partner.fetch("/api/partner/menu", post({ category: "Sides", name: "Smoke Fries", description: "smoke test item", priceCents: 399 }));
  check("partner create item 201", r.status === 201, `got ${r.status}`);
  const newItemId = r.body.data._id;
  r = await partner.fetch(`/api/partner/menu/${newItemId}`, patch({ priceCents: 449, isSoldOut: true }));
  check("partner patch item", r.status === 200 && r.body.data.priceCents === 449 && r.body.data.isSoldOut === true);
  r = await partner.fetch(`/api/partner/menu/${newItemId}`, { method: "DELETE" });
  check("partner delete item", r.status === 200);
  r = await partner.fetch("/api/partner/stats");
  check("partner stats", r.status === 200 && typeof r.body.data.revenueCents === "number");

  // Notifications
  r = await demo.fetch("/api/notifications");
  check("notifications list", r.status === 200 && Array.isArray(r.body.data.notifications));
  r = await demo.fetch("/api/notifications/read-all", { method: "POST" });
  check("mark all read", r.status === 200);

  // Ownership hiding on order detail
  r = await cust.fetch(`/api/orders/${orderId}`);
  check("foreign order 404", r.status === 404, `got ${r.status}`);

  // Logout then reuse -> 401 on protected
  r = await cust.fetch("/api/auth/logout", { method: "POST" });
  check("logout 200", r.status === 200);
  r = await cust.fetch("/api/cart");
  check("post-logout cart 401", r.status === 401, `got ${r.status}`);

  // Unauthenticated mutation -> 401
  r = await anon.fetch("/api/cart", post({ restaurantId: restId, menuItemId: burger._id, quantity: 1, options: [], replaceCart: false }));
  check("anon cart add 401", r.status === 401, `got ${r.status}`);

  console.log(`\nSMOKE PASSED: ${passed} assertions`);
}

main().catch((e) => {
  console.error("SMOKE ERROR:", e);
  process.exit(1);
});
