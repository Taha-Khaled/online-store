# Data Model: Frontend Shopping (006-frontend-shopping)

The frontend stores no data of its own except the guest cart (browser) and one short-lived flash
cookie. Everything else is read from the 003 API on the server. API types are written by hand in
`src/lib/api/types.ts` (005 convention) from `specs/003-backend-shopping/contracts/api.md`.

## Browser storage

### Guest cart — `localStorage["store_guest_cart_v1"]`

```json
{ "lines": [ { "variantId": 87, "slug": "basic-ribbed-top", "quantity": 2 } ] }
```

| Field | Rule (`guestLineSchema`) |
|---|---|
| `variantId` | integer, 1 … 2³¹−1 |
| `slug` | `^[a-z0-9]+(?:-[a-z0-9]+)*$`, 1–200 chars |
| `quantity` | integer 1–5 |

Normalization on every read (`normalizeGuestLines`, pure): drop invalid entries (and a non-object
or unparsable value → empty cart); combine duplicate `variantId`s (sum, cap 5, first slug kept);
keep the first 30. Untrusted: used only as ids and quantities to send to the store's server.

Operations (pure, then saved): `addGuestLine(lines, entry, maxQuantity) → { lines, result }` with
`result` ∈ `added | capped | atLimit | cartFull`; `setGuestQuantity(lines, variantId, q)` (1–5);
`removeGuestLine(lines, variantId)`; `clearGuestCart()`. `guestUnitCount(lines) = Σ quantity`.

### Merge flash cookie — `store_merge_result`

Not httpOnly; `Path=/`, `Max-Age=60`, `SameSite=Lax`, `Secure` in production. Value:
`encodeURIComponent(JSON)` of

```json
{ "id": "k3j9…", "ok": true,
  "adjustments": [ { "name": "Classic Cotton T-Shirt", "reason": "outOfStock", "quantity": 0 } ],
  "more": 0 }
```

`reason` ∈ `variantNotFound | outOfStock | cartFull | quantityReduced`; `name` null → "An item";
`more` = entries left out to stay under 3,000 characters. Read with a zod schema; anything invalid
is deleted and ignored. No token, no secret, no personal data ([research R4](research.md#r4-merge-on-loginregister-the-redirect-problem-critical-design)).

## API types added (003)

```ts
type CartLineStatus = 'available' | 'quantityReduced' | 'outOfStock' | 'unavailable'

interface CartItem {            // GET /api/cart items[]
  itemId: number; variantId: number; productName: string; slug: string
  colorName: string; sizeName: string; unitPrice: number; lineTotal: number
  imageUrl: string | null; quantity: number; maxQuantity: number; status: CartLineStatus
}
interface Cart {
  items: CartItem[]; itemCount: number   // itemCount = lines (not shown)
  subtotal: number; shippingFee: number; total: number; canCheckout: boolean
}
interface MergeAdjustment { variantId: number; reason: MergeReason; requestedQuantity: number; quantity: number }
interface MergeResult { cart: Cart; adjustments: MergeAdjustment[] }

type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled'
interface OrderSummary { id: number; orderNumber: string; status: OrderStatus; itemCount: number; total: number; createdAt: string }
interface OrderItem { productVariantId: number; productName: string; colorName: string; sizeName: string; unitPrice: number; quantity: number; lineTotal: number }
interface OrderDetails {
  id: number; orderNumber: string; status: OrderStatus; createdAt: string; updatedAt: string
  shippingName: string; shippingPhone: string; city: string; addressLine: string; notes: string | null
  items: OrderItem[]; subtotal: number; shippingFee: number; total: number; canCancel: boolean
}
interface PlaceOrderInput { shippingName: string; shippingPhone: string; city: string; addressLine: string; notes?: string }
// Error details
interface InsufficientStockDetails { variantId: number; maxQuantity: number }
interface CartChangedDetails { items: { itemId: number; variantId: number; status: CartLineStatus; maxQuantity: number }[] }
```

`PagedResult<OrderSummary>` reuses the 005 `PagedResult<T>`.

## View models (shared by guest and customer carts)

```ts
interface CartLineView {
  key: string                 // `item-<itemId>` or `variant-<variantId>`
  itemId: number | null       // null for guest lines
  variantId: number; slug: string | null
  productName: string | null  // null only for an unavailable guest line with no product
  colorName: string | null; sizeName: string | null
  unitPrice: number | null; lineTotal: number | null
  imageSrc: string            // absolute URL or the placeholder
  quantity: number; maxQuantity: number; status: CartLineStatus
}
interface CartView {
  lines: CartLineView[]
  unitCount: number           // Σ quantity (header)
  subtotal: number            // available lines only
  shipping: { fee: number; total: number; canCheckout: boolean } | null   // null for guests
}
```

Built by `fromServerCart(cart, imagesBaseUrl)` and by the guest resolver. Status for guest lines:
`lineStatus({ productFound, variantFound, maxQuantity, quantity })` — unavailable → out of stock →
quantity reduced → available (in that order; [research R2](research.md#r2-guest-cart-resolver-server-action)).

## Form models

| Form | Fields (rules) | Schema |
|---|---|---|
| Checkout | `shippingName` 2–100 (prefilled with the session's full name), `shippingPhone` ≤ 20 `^\+?[0-9]+$`, `city` 2–100, `addressLine` 5–300, `notes` ≤ 500 optional; all trimmed | `checkoutSchema` |
| Login / register (005) | unchanged fields + `guestCart: GuestLine[]` (optional, validated with `guestLinesSchema` on the server; invalid → no merge, login unaffected) | `loginSchema` / `registerSchema` + `guestLinesSchema` |

## URL state

| Route | Parameter | Rule |
|---|---|---|
| `/cart` | `notice` | `empty` \| `unavailable`; anything else ignored |
| `/account/orders` | `page` | integer ≥ 1, else 1; page size fixed at 10 |
| `/account/orders/[id]` | `id` | `^[1-9][0-9]{0,9}$` and ≤ 2³¹−1, else 404 |
| `/account/orders/[id]` | `placed` | `1` shows the thank-you message; anything else ignored |

## Order status labels

| API status | Label | Cancel shown |
|---|---|---|
| Pending | Pending | when `canCancel` |
| Confirmed | Confirmed | no |
| Shipped | Shipped | no |
| Delivered | Delivered | no |
| Cancelled | Cancelled | no |

The cancel button follows `canCancel` only (the API decides); labels come from one map.
