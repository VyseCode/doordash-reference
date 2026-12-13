# Dashbite — Feature Matrix

Fictional food-delivery reference clone inspired by DoorDash web. Brand: **Dashbite**.
Every row is a contract: Feature | Actor | Workflow | Data/API | UI surface | Edge cases | Tier.
Tick only when verified end-to-end (browser + smoke).

## Core workflows (Tier 0)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier | Done |
|---|---------|-------|----------|----------|----|------------|------|------|
| 1 | Register customer | Guest | Sign up form → 201 + cookie → home | POST /api/auth/register | /login (signup tab) | dup email 409, weak pw 400 | 0 | |
| 2 | Login / logout | Customer | Login → httpOnly cookie; logout clears | POST /api/auth/login, /logout | /login, nav menu | wrong pw 401, tampered token 401 | 0 | |
| 3 | Session boot | Any | GET /me returns {user:null} 200 when anon | GET /api/auth/me | AppShell boot check | never 401 on /me | 0 | |
| 4 | Browse restaurants | Customer | Home grid, category chips, filters | GET /api/restaurants | / home | empty → EmptyState | 0 | |
| 5 | Search restaurants + dishes | Customer | Query → grouped results | GET /api/search?q= | /search, nav search | escapeRegex, min 2 chars, miss → empty | 0 | |
| 6 | Restaurant detail + menu | Customer | Open restaurant → categories + items | GET /api/restaurants/:slug | /restaurants/[slug] | closed → banner, sold-out items | 0 | |
| 7 | Item customization | Customer | Modal: modifiers, extras, qty, instructions | POST cart lines w/ options | ItemModal | required modifier missing 400 | 0 | |
| 8 | Cart (per-restaurant) | Customer | Add/change restaurant prompt, qty +/-, remove | GET/POST/PATCH/DELETE /api/cart | Cart drawer | cross-restaurant → confirm replace | 0 | |
| 9 | Checkout | Customer | Address, tip, simulated payment → order | POST /api/orders | /checkout | below min order 400, closed 400 | 0 | |
| 10 | Order tracking | Customer | Poll status pipeline w/ dasher card + SVG route | GET /api/orders/:id | /orders/[id] | cancel rules by status | 0 | |
| 11 | Order history | Customer | List past orders, reorder | GET /api/orders, POST /api/orders/:id/reorder | /orders | reorder sold-out skipped | 0 | |
| 12 | Rate order | Customer | Rate restaurant + dasher after delivery | POST /api/orders/:id/rating | /orders/[id] | rate before delivered 409 | 0 | |
| 13 | Favorites | Customer | Heart toggle on cards + favorites page | POST/DELETE /api/favorites | cards, /favorites | idempotent toggle | 0 | |
| 14 | Addresses CRUD | Customer | Add/edit/delete/set-default delivery addresses | /api/addresses | /account/addresses, checkout picker | delete default → promote next | 0 | |
| 15 | Delivery zones | System | Address ZIP checked against zone list | zone field on address | checkout warning | out-of-zone → 400 at checkout | 0 | |

## Secondary features (Tier 1)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier | Done |
|---|---------|-------|----------|----------|----|------------|------|------|
| 16 | Category chips filter | Customer | Chip → filter grid by cuisine/category | GET /api/restaurants?category= | home chips row | "All" resets | 1 | |
| 17 | Sort & filters | Customer | Sort by rating/fee/time; offers-only; open-now | query params | home filter bar | clamped params | 1 | |
| 18 | Promos | Customer | Promo badge on card; % off applied server-side | promo fields on Restaurant | cards, checkout line | expired promo ignored | 1 | |
| 19 | Tip selector | Customer | Preset % or custom cents | checkout body | /checkout | tip 0 allowed | 1 | |
| 20 | Simulated payment | Customer | Test cards (4242… ok, 4000…0002 declined) | lib/adapters/payment.ts | /checkout | declined → 402, cart intact | 1 | |
| 21 | Cancel order | Customer | Cancel while Confirmed/Preparing | POST /api/orders/:id/cancel | tracking page | after pickup → 409 | 1 | |
| 22 | Notifications inbox | Customer | Order events create notifications; mark read | GET /api/notifications | bell dropdown, /account | unread count badge | 1 | |
| 23 | Profile settings | Customer | Name, phone, preferences (dietary) | PATCH /api/me | /account | locked fields 400 | 1 | |
| 24 | Dasher role account | Dasher | Seeded dasher; sees assigned deliveries | GET /api/dasher/orders | /dasher | customer role → 403 | 1 | |
| 25 | Partner dashboard | Partner | Own restaurant orders: accept → ready | GET /api/partner/orders, PATCH status | /partner | other partner's order 404 | 1 | |
| 26 | Partner menu CRUD | Partner | Create/edit items, toggle sold-out, prices | /api/partner/menu | /partner/menu | price cents ≥0 | 1 | |
| 27 | Restaurant hours / open-closed | System | Open computed from hours vs now (simulated clock offset) | isOpen() helper | cards + detail banner | closed → checkout blocked | 1 | |
| 28 | Health endpoint | System | GET /api/health 200 {ok:true} | — | smoke | DB down → 503 | 1 | |

## Creative enhancements (Tier 2 — beyond the reference)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier | Done |
|---|---------|-------|----------|----------|----|------------|------|------|
| 29 | **Group order** | Host + guests | Host creates group cart link (code), guests join & add items, host checks out | /api/groups | /groups/[code], cart drawer | join closed group 409, host-only checkout | 2 | |
| 30 | **Scheduled orders** | Customer | Pick slot (today +30m…+7d); order fires at slot (simulated) | scheduledFor on Order | checkout slot picker, /orders badge | past slot 400 | 2 | |
| 31 | **Nutrition & allergen filters** | Customer | Per-item kcal/protein/allergens; filter menu + dietary prefs | fields on MenuItem | item modal, menu filter chips | unknown allergen → item hidden when filtered | 2 | |
| 32 | **DashPass-style subscription** | Customer | "Dashbite Pass": $0 delivery fee; savings counter vs fees paid | subscription on User + savings ledger | /account/pass, checkout line | inactive pass → fee applies | 2 | |
| 33 | **Live tracking schematic** | Customer | SVG route map: restaurant → dasher → home, progress by status | derived from order status | /orders/[id] | pre-pickup shows restaurant pin only | 2 | |
| 34 | **Savings calculator** | Customer | Pass page: fees saved this month, break-even orders | computed from orders | /account/pass | no orders → $0 state | 2 | |

## Settings / admin / discover / search surfaces (Tier 2)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier | Done |
|---|---------|-------|----------|----------|----|------------|------|------|
| 35 | Account hub | Customer | Tabs: profile, addresses, pass, notifications | /account/* | /account | anon → redirect login | 2 | |
| 36 | Search page | Customer | Full results: restaurants + dishes sections | GET /api/search | /search?q= | empty query → prompt state | 2 | |
| 37 | Cuisine browse pages | Customer | Chip deep-link /cuisine/[slug] | GET /api/restaurants?cuisine= | /cuisine/[slug] | unknown cuisine → empty state | 2 | |
| 38 | Help / FAQ | Guest | Static help page, contact simulated | — | /help | — | 2 | |
| 39 | Dasher earnings view | Dasher | Completed deliveries + simulated earnings | GET /api/dasher/stats | /dasher | no deliveries → $0 | 2 | |
| 40 | Partner stats | Partner | Orders today, revenue (cents), avg rating | GET /api/partner/stats | /partner | — | 2 | |

## Platform polish (Tier 3)

| # | Feature | Actor | Workflow | Data/API | UI | Edge cases | Tier | Done |
|---|---------|-------|----------|----------|----|------------|------|------|
| 41 | Toasts | Any | Success/error toasts on mutations | — | global toaster | auto-dismiss | 3 | |
| 42 | Skeletons | Any | Grid/menu skeletons mirror geometry | — | loading states | — | 3 | |
| 43 | Empty states | Any | Favorites/orders/search empties with CTA | — | EmptyState | — | 3 | |
| 44 | Error envelope | Any | {ok:false,error:{code,message}} everywhere | lib/errors.ts | api-client | no stack leakage | 3 | |
| 45 | Polling w/ backoff | Customer | Tracking polls 3s→15s backoff, stops at Delivered | useLiveQuery | /orders/[id] | cleanup on unmount | 3 | |
| 46 | Keyboard a11y | Any | Focus rings, Esc closes drawer/modal, aria labels | — | all | — | 3 | |
| 47 | Responsive | Any | 375/768/1280 layouts, bottom cart bar on mobile | — | all | no h-scroll | 3 | |
| 48 | Unit tests | Dev | Zod schemas, money math, status machine, escapeRegex, cursor | tests/unit | — | — | 3 | |
| 49 | HTTP smoke | Dev | Full cookie-jar matrix vs prod build | scripts/smoke.mjs | — | exit non-zero on fail | 3 | |
| 50 | Idempotent seed | Dev | seedKey upserts; run twice = no-op | scripts/seed.ts | — | DB guard `_ref` | 3 | |
