# Contract: Pages and Routes (006-frontend-shopping)

Extends [005 routes](../../005-frontend-store/contracts/routes.md). Pages are Server Components;
(C) marks the interactive Client Component inside.

| Route | Access | Data (API, from the server) | Content |
|---|---|---|---|
| `/products/[slug]` (005) | all | unchanged | + add-to-cart (C): visitors → guest store; customers → `addToCartAction`; admins → not rendered |
| `/cart` | visitor, Customer (admin → `/admin`) | Customer: `GET /api/cart`; visitor: none (C resolves via `resolveGuestCartAction`) | lines (C quantity, remove), "Clear cart" with confirmation (C), subtotal; Customer: shipping, total, "Checkout" enabled when `canCheckout`; visitor: "shipping is added at checkout", "Log in to check out" → `/login?returnUrl=%2Fcheckout`; empty state; `?notice=` message |
| `/checkout` | Customer (visitor → login; admin → `/admin`) | `GET /api/cart` | empty → `/cart?notice=empty`; `!canCheckout` → `/cart?notice=unavailable`; read-only summary, shipping form (C) prefilled with the session's full name, "Payment: cash on delivery", "Place order" |
| `/account` (005) | Customer | unchanged | + link "My orders" → `/account/orders` (replaces "Your orders will appear here.") |
| `/account/orders` | Customer | `GET /api/orders?page=&pageSize=10` | table/list: order number (link), date (Cairo), status label, item count, total; pagination; empty state |
| `/account/orders/[id]` | Customer | `GET /api/orders/{id}` | status, created/updated (Cairo), shipping details, notes, items (snapshot), subtotal, shipping, total; cancel (C) when `canCancel`; `?placed=1` → thank-you banner + "Keep shopping" (`/products`) and "See all orders" |

A 401 from the API on `/cart`, `/checkout` or `/account/orders/**` → `/auth/session-ended?returnUrl=<path>`
(005). Unknown, foreign or malformed order id → `notFound()`.

## Route rules (`decideRoute`, extended)

| Path | Visitor | Customer | Admin |
|---|---|---|---|
| `/checkout` | `/login?returnUrl=%2Fcheckout` | next | `/admin` |
| `/cart` | next | next | `/admin` |
| `/account/orders/**` | login (005 `/account` rule) | next | `/admin` |

All other rows unchanged from 005.

## Layout (every page)

Cart slot in the header ([research R6](../research.md#r6-header-cart-slot)): visitor → `GuestCartCount`
(C); Customer → link with the server count (Σ quantities of `GET /api/cart`; on error, no number);
Admin → nothing. `MergeResultNotice` (C) is mounted once below the header.

## Accessibility

Cart icon link: `aria-label="Cart, N items"`. Quantity controls reuse the 005 stepper pattern
(labelled buttons, `output` with `aria-live`). Messages next to buttons use `role="status"`
(confirmations) or `role="alert"` (errors). Confirmation dialogs are shadcn `AlertDialog` (focus
trapped, Escape cancels). Tables of orders collapse to stacked rows on phone widths.
