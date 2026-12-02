# Contract: Server Actions (006-frontend-shopping)

Every action is `'use server'`, validates its input with zod before any API call (FR-035), calls
the API only through `lib/api/client.ts`, and never returns a raw API code or message. Messages
come from `friendlyMessage` (`lib/api/error-messages.ts`). "Revalidate" =
`revalidatePath('/', 'layout')` ([research R5](../research.md#r5-refreshing-server-rendered-parts-after-a-change)).
"Session ended" = `redirect('/auth/session-ended?returnUrl=<path>')` on a 401 (005).

```ts
type ActionResult = { ok: true } | { ok: false; message: string }
```

## Guest cart — `lib/cart/guest-actions.ts`

### `resolveGuestCartAction(input: unknown): Promise<GuestCartResult>`

```ts
type GuestCartResult = { ok: true; cart: CartView } | { ok: false }
```

| Input | Result |
|---|---|
| not a valid `GuestLine[]` (≤ 30, ids, slug, quantity 1–5, no duplicates) | `{ ok: false }` |
| `[]` | `{ ok: true, cart: { lines: [], unitCount: 0, subtotal: 0, shipping: null } }` |
| valid lines | one `GET /api/products/{slug}` per distinct slug, in parallel; lines mapped with `lineStatus`; order kept |
| any product call fails (network, 5xx) | `{ ok: false }` |

Public (no session needed); never calls a cart endpoint.

## Login / register (005, extended) — `lib/auth/actions.ts`

Input gains `guestCart?: unknown`. After the API login/register succeeds and the session cookies
are written:

| Case | Merge call | Flash cookie `store_merge_result` | Guest cart in browser |
|---|---|---|---|
| role Admin | none | not written | kept |
| `guestCart` missing, empty or invalid | none | not written | kept (invalid is cleaned by the store on next read) |
| Customer, merge 200, no adjustments | `POST /api/cart/merge` with `accessToken` | `{ ok: true, adjustments: [] }` | cleared |
| Customer, merge 200, adjustments | same | `{ ok: true, adjustments: [named…] }` | cleared; summary shown |
| Customer, merge fails (any error) | same | `{ ok: false, adjustments: [] }` | kept |

Then `redirect(safeReturnUrl(returnUrl, landingPage(role)))` exactly as in 005. Login failures
(invalid credentials, field errors) are unchanged and never touch the cart. Names for adjustments:
`getProduct(slug)` of the guest line with that `variantId`; `null` when the product is missing or
the variant is not in it.

## Customer cart — `lib/cart/actions.ts`

| Action | Input (validated) | API | Success | Errors → message |
|---|---|---|---|---|
| `addToCartAction` | `{ variantId, quantity 1–5, returnPath }` | `POST /api/cart/items` | revalidate; `{ ok: true }` | `maxQuantityExceeded` "You can buy at most 5 of each item."; `insufficientStock` with `details.maxQuantity` n>0 "Only n available in total." / 0 "This size is out of stock."; `cartFull` "Your cart is full (30 different items)."; `variantNotFound` "This item is no longer available."; 401 → session ended (`returnPath` through `safeReturnUrl`) |
| `updateCartItemAction` | `{ itemId, quantity 1–5 }` | `PUT /api/cart/items/{itemId}` | revalidate | `insufficientStock` as above; `cartItemNotFound` / `variantNotFound` revalidate + "This item is no longer in your cart." / "…no longer available."; 401 → session ended (`/cart`) |
| `removeCartItemAction` | `{ itemId }` | `DELETE /api/cart/items/{itemId}` | revalidate | `cartItemNotFound` → revalidate, treated as success |
| `clearCartAction` | — | `DELETE /api/cart` | revalidate | generic |

Any other code → `GENERIC_ERROR_MESSAGE`. `returnPath` is accepted only if `safeReturnUrl` keeps it.

## Orders — `lib/orders/actions.ts`

### `placeOrderAction(input: unknown): Promise<PlaceOrderFailure>` (redirects on success)

```ts
type PlaceOrderFailure =
  | { ok: false; fieldErrors: Partial<Record<CheckoutField, string>> }
  | { ok: false; formError: string }
  | { ok: false; changedItems: { name: string; colorName: string | null; sizeName: string | null;
                                 status: CartLineStatus; maxQuantity: number }[] }
```

| Case | Behaviour |
|---|---|
| invalid input | `fieldErrors` from `checkoutSchema` (no API call) |
| 201 | revalidate; `redirect('/account/orders/<id>?placed=1')` |
| 409 `cartChanged` | `GET /api/cart`, match `details.items[].itemId` → lines; `changedItems` (unmatched → name "An item") |
| 400 `cartEmpty` | revalidate; `redirect('/cart?notice=empty')` |
| 409 `checkoutConflict` | `formError` "Please try again." |
| 400 `validationFailed` | `fieldErrors` from the API's field names (same as the form's) |
| 401 | session ended (`/checkout`) |
| other | `formError` generic |

### `cancelOrderAction(input: unknown): Promise<ActionResult>`

Input `{ orderId }` (positive integer). `POST /api/orders/{id}/cancel`.

| Case | Behaviour |
|---|---|
| 200 | revalidate; `{ ok: true }` (page re-renders: Cancelled, no button) |
| 409 `orderCannotBeCancelled` | revalidate; "This order can no longer be cancelled." |
| 409 `orderConflict` | "Please try again." |
| 404 `orderNotFound` | "We couldn't find that order." |
| 401 | session ended (`/account/orders/<id>`) |

## Error map additions (`friendlyMessage`)

`cartEmpty`, `maxQuantityExceeded`, `cartItemNotFound`, `variantNotFound`, `orderNotFound`,
`insufficientStock`, `cartFull`, `cartChanged`, `checkoutConflict`, `orderCannotBeCancelled`,
`orderConflict` — texts as in the tables above; codes with details (`insufficientStock`) are
formatted by the action.
