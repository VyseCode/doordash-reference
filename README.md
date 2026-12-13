# Dashbite — Food Delivery Reference Clone

An independent reference implementation inspired by DoorDash web, built for learning. **Not affiliated with or endorsed by DoorDash.** All brand names, restaurants, people, and data are fictional; food imagery is CSS gradient placeholders; no real logos or assets are used.

Dashbite recreates the DoorDash customer experience — browse restaurants, customize items, check out, and track your delivery live — plus partner and dasher surfaces, on a scalable Next.js 16 + MongoDB modular monolith.

## Features

### Customer (core)
- **Auth** — register/login/logout for customer, partner, and dasher roles; bcryptjs password hashing (cost 12), `jose` JWT in an httpOnly cookie; `GET /api/auth/me` returns `{user:null}` with 200 when anonymous.
- **Browse** — restaurant grid with category chips, cuisine pages, sort (rating / fee / time / distance), offers-only and open-now filters, clamped pagination.
- **Search** — restaurants + dishes grouped results; regex-escaped queries (`escapeRegex`), min 2 chars, capped length/results.
- **Restaurant pages** — hero, rating/fee/ETA meta, promo badges, open/closed computed from simulated hours, sticky category rail, sold-out states.
- **Menu customization** — modifier groups (required/single/multi) with extras; prices are **recomputed server-side** from the menu definition, never trusted from the client.
- **Cart** — one restaurant at a time (cross-restaurant add asks to replace), quantity steppers, per-line special instructions, group-cart awareness.
- **Checkout** — saved addresses (CRUD, default handling, simulated delivery-zone check), tip presets/custom, simulated payment with labeled test cards, promo % off and Dashbite Pass fee waiver applied server-side, integer-cent totals.
- **Order tracking** — server-side simulated progression Confirmed → Preparing → Ready → Picked up → On the way → Delivered (timed, advanced on reads), dasher card (name, rating, vehicle), SVG route schematic, cancel rules by status, reorder, post-delivery ratings for restaurant + dasher.
- **Favorites** — heart toggle on cards and a favorites page.
- **Notifications** — order lifecycle events create inbox notifications with unread badge; mark read / mark all read.
- **Account** — profile (name, phone, dietary prefs, allergen avoid-list), addresses, notifications.

### Partner
- Dashboard with own-restaurant orders (accept → preparing → ready, cancel), stats (orders today, active orders, revenue in cents), and full menu CRUD (create/edit/delete items, prices, sold-out toggles).

### Dasher (simulated)
- Assigned deliveries list and earnings view (completed deliveries, simulated earnings, rating).

## Creative enhancements

Beyond the core DoorDash loop, Dashbite adds:

1. **Group orders** — a host creates a shared cart for a restaurant and gets a 6-character code (`/groups/[code]`); guests join with the code, add their own items (shown per-member on the group page), and the host checks out for everyone. Seeded open group: `TEAM42`.
2. **Scheduled orders** — pick a delivery slot (≥5 min out, ≤7 days) at checkout; the order sits in `scheduled` status and fires into the pipeline at its slot (simulated clock).
3. **Nutrition & allergen intelligence** — every menu item carries calories, protein, and allergen tags; the item modal shows nutrition badges, and customers can set dietary preferences + allergen avoid-lists on their profile.
4. **Dashbite Pass subscription** — a DashPass-style membership that waives delivery fees; the account page shows a savings calculator (fees saved, break-even orders vs. the $9.99/mo price) fed by real order history.
5. **Live tracking schematic** — an SVG route map on the tracking page (restaurant → dasher → home) whose progress follows the order status, alongside the dasher card.

## Scalability notes

- **Modular monolith**: thin routes (validate → auth → service → envelope) under `app/api/`; domain services in `lib/domain/` own business rules + authorization; repositories are the Mongoose models in `models/`.
- **Indexes match queries**: compound `{userId, createdAt, _id}` order feeds, `{restaurantId, category, sortOrder}` menus, `{cuisine, rating}` browse, text indexes for search, unique `seedKey`/`email`/`slug`.
- **Lean + batched hydration**: every query uses `.lean()` with projections and limits; cross-collection hydration is one `$in` query + `Map` lookup (≤5 queries/request).
- **Pagination**: server-clamped `limit`/`page` (and cursor helpers in `lib/pagination.ts`); search input is escaped, trimmed, and capped.
- **Stateless auth**: JWT cookie sessions — no server memory; ownership-hiding 404s; central `{ok, data|error}` envelope with no stack/secret leakage.
- **Money**: integer cents everywhere; totals, fees, promos, tax, and tips computed server-side; largest-remainder splitting for shared amounts.
- **Realtime-ready**: services publish domain events via `lib/events.ts` (currently a logged no-op seam); the client polls with backoff (`useLiveQuery`) and swaps to push later without touching services.
- **Production swaps**: real payment/email adapters behind `lib/adapters/payment.ts` interface, object storage for images, rate limiting, and Atlas/sharding by changing `lib/db.ts` only.

## Setup

Prerequisites: Node 20+, a local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # PORT=4014, MONGODB_URI=.../doordash_ref, JWT_SECRET (≥32 chars)
npm run seed                 # idempotent — safe to run twice
npm run dev                  # http://127.0.0.1:4014  (or: npm run build && npm run start)
```

## Environment

| Variable | Required | Example | Purpose |
|----------|----------|---------|---------|
| `PORT` | No (default 4014) | `4014` | Assigned port for this clone |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/doordash_ref` | Mongo connection string (own `<slug>_ref` DB) |
| `JWT_SECRET` | Yes (≥32 chars) | `change-me-...` | HS256 signing secret for session cookies |

## Demo accounts

All demo accounts share password **`Demo1234!`** (bcrypt-hashed in DB).

| Email | Role | Try first |
|-------|------|-----------|
| `demo@dashbite.test` | customer (Dashbite Pass active) | Browse Ember & Oak, customize a burger, check out with the approved test card, watch tracking progress |
| `partner@dashbite.test` | partner (owns Ember & Oak Burger Co.) | `/partner` — accept incoming orders, `/partner/menu` — edit prices / toggle sold-out |
| `dasher@dashbite.test` | dasher | `/dasher` — see assigned deliveries and earnings |

Seeded world: **16 restaurants, 71 menu items, 8 users, 3 addresses, 3 favorites, 6 orders** (4 delivered+rated, 1 active in-progress, 1 scheduled), 3 notifications, 1 open group order (`TEAM42`).

## Checks

```bash
npm run lint
npm run typecheck
npm test          # 27 unit tests (node:test): money, pagination, search safety, status machine, Zod schemas, payment adapter, serialization
npm run build
npm run seed      # counts printed
npm run seed      # identical counts — idempotence proof
npm run start &   # prod server on 4014
BASE_URL=http://127.0.0.1:4014 npm run smoke   # 80-assertion HTTP cookie-jar matrix
```

## API

Envelope: success `{ ok: true, data, meta? }`, failure `{ ok: false, error: { code, message, details? } }`. Errors: 400 validation, 401 unauthenticated, 402 payment declined, 403 forbidden role, 404 not found / ownership-hidden, 409 conflict, 500 internal.

| Method | Path | Auth | Summary |
|--------|------|------|---------|
| GET | `/api/health` | public | `{status:"ok", db:"connected"}` |
| POST | `/api/auth/register` | public | Create account (customer/partner/dasher) → 201 + cookie |
| POST | `/api/auth/login` | public | Login → httpOnly cookie |
| POST | `/api/auth/logout` | any | Clear cookie |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` (200) |
| GET/PATCH | `/api/me` | user | Profile read/update (name, phone, dietary, allergens) |
| POST | `/api/me/pass` | user | Toggle Dashbite Pass |
| GET/POST | `/api/addresses` | user | List / create delivery addresses |
| PATCH/DELETE | `/api/addresses/:id` | owner | Update / delete (404 if not owned) |
| GET | `/api/restaurants` | optional | Browse: `cuisine, category, q, openNow, offers, sort, page, limit` |
| GET | `/api/restaurants/:slug` | optional | Detail + categories + menu items |
| GET | `/api/search?q=` | optional | Restaurants + dishes grouped results |
| GET/POST/DELETE | `/api/cart` | user | Cart read / add line (server-priced modifiers) / clear |
| PATCH/DELETE | `/api/cart/lines/:lineId` | user | Change quantity / remove line |
| GET/POST | `/api/orders` | user | Order history / checkout (address, tip, test card, schedule, group) |
| GET | `/api/orders/:id` | owner | Order detail (advances simulated status) |
| POST | `/api/orders/:id/cancel` | owner | Cancel while confirmed/preparing/scheduled |
| POST | `/api/orders/:id/reorder` | owner | Refill cart from a past order |
| POST | `/api/orders/:id/rating` | owner | Rate restaurant/dasher after delivery |
| GET/POST | `/api/favorites` | user | List favorites / toggle favorite |
| POST | `/api/groups` | user | Create group order → code |
| GET | `/api/groups/:code` | user | Group + per-member cart lines |
| POST | `/api/groups/join` | user | Join by code |
| POST | `/api/groups/:code/close` | host | Close/cancel group |
| GET | `/api/partner/orders` | partner | Own restaurant's orders |
| POST | `/api/partner/orders/:id/status` | partner | `preparing` / `ready` / `cancelled` |
| GET/POST | `/api/partner/menu` | partner | Menu list / create item |
| PATCH/DELETE | `/api/partner/menu/:id` | partner | Update / delete item |
| GET | `/api/partner/stats` | partner | Orders today, active, revenue cents |
| GET | `/api/dasher/orders` | dasher | Assigned deliveries |
| GET | `/api/dasher/stats` | dasher | Deliveries, earnings, rating |
| GET | `/api/notifications` | user | Inbox + unread count |
| POST | `/api/notifications/read-all` | user | Mark all read |

## Simulation boundary

- **Real**: auth (bcrypt + JWT cookie), authorization/ownership rules, cart/order state machines, server-side pricing/totals in integer cents, promos, Pass fee waiver, pagination/search safety, seed idempotence.
- **Simulated** (behind adapters/seams, labeled in the UI): payments (`lib/adapters/payment.ts` — test cards `4242…` approved, `4000…0002` declined, Luhn-checked), delivery progression (timed status durations advanced on reads), dasher assignment (random seeded dasher at pickup), restaurant open/closed (hours vs. local clock), delivery zones (fixed ZIP list), group-order sharing (single-DB carts keyed by member).
- No real charges, emails, or deliveries occur. The seam for production is the `PaymentAdapter` interface plus `lib/events.ts#publish`.

## Known limitations

- Tracking is poll-based (3s → 15s backoff), not push; status advances only when an order is read (list/detail/partner/dasher views call the same advancement).
- Dasher assignment is random among seeded dashers at pickup; there is no dasher accept/reject flow or live GPS — the route schematic is derived from status, not coordinates.
- Group checkout charges the host's card for the whole shared cart; per-member payment splitting is not implemented (split helpers exist in `lib/money.ts`).
- Restaurant hours use the server's local timezone; there is no per-user timezone handling.
- Search is regex/prefix-based over names/descriptions (escaped + capped), not a full-text relevance engine.
- Images are CSS gradient placeholders; no uploads or object storage.
- Rate limiting is not implemented (documented production swap).
