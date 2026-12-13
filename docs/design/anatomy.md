# Dashbite — Anatomy Map (DoorDash web reference)

Observed from DoorDash web (desktop ≥1280px) and recreated with fictional brand/data.
No logos, photos, or proprietary artwork copied; food imagery = CSS gradient placeholders.

## Layout skeleton

- **Top nav (fixed, 64px, white, bottom hairline border):**
  - Left: hamburger (mobile) + wordmark logo (red rounded square mark + "Dashbite" bold).
  - Center-left: delivery address pill ("Deliver to · 123 Main St") with chevron — opens address picker.
  - Center: search input (rounded-full, gray-100 bg, magnifier icon, placeholder "Search Dashbite").
  - Right: "Log in / Sign up" text buttons (anon) or avatar menu (authed); cart button (dark pill with count badge) — opens cart drawer.
- **Category chips row** (sticky under nav on home): horizontally scrollable pills with small gradient thumb + label; active = dark bg.
- **Main column:** max-width ~1240px, 24px gutters. Section heading 20px/700. Restaurant grid: 3 cols desktop, 2 tablet, 1 phone; 24px gaps.
- **Restaurant card:** 16:9 gradient image area (top-left promo badge, top-right heart), name 16px/600, meta row (rating star · fee · time) 13px secondary, cuisine · distance muted.
- **Restaurant page:** hero banner (gradient, 200px), name 28px/700, meta chips row, sticky category rail (left, 220px) + menu list (right): category headings 20px, item rows (name, desc 2-line clamp, price, gradient thumb 120px, "+" add button bottom-right of thumb).
- **Cart drawer (right, 400px):** restaurant name, line items w/ qty stepper, subtotal/fees/total, "Go to checkout" red button. Overlay scrim.
- **Checkout:** two-column (form left 2fr, summary right 1fr sticky). Sections: Delivery address, Delivery time (ASAP / schedule slots), Payment (test cards), Tip selector (preset pills + custom). Place-order red button.
- **Tracking:** status headline 24px, vertical timeline (check icons), dasher card (avatar initials, name, rating, vehicle), SVG route schematic, order summary, rate stars after delivery.
- **Footer:** muted links, fictional disclaimer.

## Dimensions & density

- Nav height 64px; page gutter 24px; card radius 12px; image radius 12px; pill radius 999px; modal radius 16px; drawer radius 0 (edge) / 16px inner.
- Spacing scale 4px base: 4/8/12/16/20/24/32/40. Comfortable density (cards), compact rows in cart (48px).
- Touch targets ≥40px on mobile.

## Typography

- Geometric/humanist sans stack: `Inter, ui-sans-serif, -apple-system, "Segoe UI", sans-serif`.
- Scale: 12 (micro labels, uppercase tracking-wide), 13 (meta), 14 (body), 16 (card titles), 20 (section), 24 (page), 28 (restaurant name). Weights 400/500/600/700. Headings letter-spacing -0.01em.

## Color (tokens in globals.css)

- App bg `#ffffff` (DoorDash web is white-first), panel `#f7f7f7`, hover `#f0f0f0`, active `#ebebeb`.
- Text primary `#191919`, secondary `#545454`, muted `#767676`.
- Border subtle `#e6e6e6`.
- Accent (brand red, fictional Dashbite): `#eb1700`-family → token `--accent: #e4002b`? DoorDash red is #EB1700; we use a close-but-own `#e01e26`? To stay "almost exactly like" while fictional: `--accent: #eb1700` is a color, not a trademarked asset; brand name/mark differ. Use `#eb1700`.
- Success `#0a7d42`, warning `#b25e09`, danger `#c81e1e`.
- Separation via hairline borders + lightness steps (white-first product), shadows only on menus/modals/drawer.

## Iconography

Inline SVG, 24px grid, 2px stroke, rounded caps, `currentColor`. Sizes: 16 inline, 20 nav/rows, 24 headers. No emoji as UI icons.

## Signature micro-interactions

- Chip row: active pill inverts to dark; horizontal scroll with fade edges.
- Card hover: image scales 1.02, shadow lifts one step.
- Heart favorite: fills red with 150ms scale pop.
- Cart drawer slides 200ms ease-out; scrim fades.
- Item modal: sheet rises from bottom on mobile, centered card on desktop.
- Tracking timeline: completed steps fill accent→green check; current pulses.
- Buttons: `active:scale-[0.98]`, 120ms transitions, `prefers-reduced-motion` respected.

## Responsive

- ≥1024: 3-col grid, sticky category rail, drawer 400px.
- 768–1023: 2-col grid, category rail collapses to horizontal chips.
- <768: 1-col, bottom sticky cart bar when cart non-empty, nav search collapses below logo row.
