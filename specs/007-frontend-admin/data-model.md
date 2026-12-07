# Data Model: Frontend Admin (007-frontend-admin)

The admin area stores nothing of its own. Everything is read from and written to the 004 admin API
on the store's server. Types are written by hand in `src/lib/api/admin/types.ts` from
`specs/004-backend-admin/contracts/api.md`; dates are ISO 8601 UTC strings.

## API types (004)

```ts
interface Lookups {
  colors: { id: number; name: string; hex: string }[]
  sizes: { id: number; name: string; displayOrder: number }[]          // by display order
  categories: { id: number; name: string; slug: string;
                children: { id: number; name: string; slug: string }[] }[]
}

type AdminProductSort = 'newest' | 'nameAsc' | 'nameDesc' | 'priceAsc' | 'priceDesc'

interface AdminProductListItem {
  id: number; name: string; slug: string; category: { id: number; name: string }
  price: number; isActive: boolean; isFeatured: boolean
  variantCount: number; totalStock: number; mainImageUrl: string | null; hasLowStock: boolean
}

interface AdminVariant {
  id: number; colorId: number; colorName: string; sizeId: number; sizeName: string
  sku: string; stock: number; version: string            // version: concurrency token (base64)
}

interface AdminImage {
  id: number; url: string; colorId: number | null; colorName: string | null
  displayOrder: number; isMain: boolean
}

interface AdminProductDetails {
  id: number; name: string; slug: string; description: string; price: number
  category: { id: number; name: string; parentName: string }
  isActive: boolean; isFeatured: boolean; createdAt: string
  variants: AdminVariant[]; images: AdminImage[]
}

interface AdminCategory { id: number; name: string; slug: string; parentId: number | null }

interface AdminOrderSummary {
  id: number; orderNumber: string; status: OrderStatus           // OrderStatus from 006
  customerName: string; customerEmail: string; itemCount: number; total: number; createdAt: string
}

interface AdminOrderDetails {
  id: number; orderNumber: string; status: OrderStatus; createdAt: string; updatedAt: string
  customer: { id: number; fullName: string; email: string; phone: string }
  shippingName: string; shippingPhone: string; city: string; addressLine: string; notes: string | null
  items: OrderItem[]                                               // OrderItem from 006
  subtotal: number; shippingFee: number; total: number
  allowedNextStatuses: OrderStatus[]
}

interface DashboardStats {
  from: string; to: string; totalRevenue: number; totalOrders: number
  ordersByStatus: { pending: number; confirmed: number; shipped: number; delivered: number; cancelled: number }
  bestSellers: { productId: number; productName: string; unitsSold: number }[]
  lowStockVariants: { variantId: number; productName: string; colorName: string; sizeName: string;
                      sku: string; stock: number }[]
}

// Error details
interface ProductNotReadyDetails { hasVariants: boolean; hasImages: boolean }
interface StockChangedDetails { variantId: number; stock: number; version: string }
interface InvalidStatusTransitionDetails { status: OrderStatus; allowedNextStatuses: OrderStatus[] }
```

`PagedResult<T>` is the 005 type (`items, page, pageSize, totalCount, totalPages`).

## Form models (zod, shared by the form and its Server Action)

| Form | Field | Rule (API's) |
|---|---|---|
| Product (create/edit) | `name` | trimmed, 2–200, at least one letter or digit (slug not empty) |
| | `slug` | optional; trimmed; when given: slug form `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 200, not `filters`. Create: empty → `null` (generated). Edit: prefilled with the current slug; empty → `null` (kept) |
| | `description` | trimmed, ≤ 2000, may be empty |
| | `price` | number > 0, ≤ 1,000,000, at most 2 decimals |
| | `categoryId` | id of a child category from the lookups |
| | `isFeatured` | boolean |
| New variant | `colorId`, `sizeId` | ids from the lookups |
| | `stock` | integer 0–10,000 |
| Stock edit | `variantId` | positive integer |
| | `stock` | integer 0–10,000 |
| | `version` | non-empty string (the token the page loaded, or the one from a conflict) |
| Image upload | `file` | one file; MIME `image/jpeg`, `image/png` or `image/webp` (and a matching extension in the browser); 1 B – 5 MiB (5,242,880 B) |
| | `colorId` | optional; a color the product has variants in |
| | `isMain` | boolean, default false |
| Image update | `isMain` | `true` only (making another image main; unsetting is not offered) |
| | `displayOrder` | integer 1–1,000 |
| Category create | `name` | trimmed, 2–100, at least one letter or digit |
| | `parentId` | `null` (top level) or the id of a top-level category |
| Category rename | `name` | as above |
| Dashboard range | `from`, `to` | `YYYY-MM-DD` Cairo dates; `from ≤ to`; converted span ≤ 366 days |
| Order filters | `status` | one of the five statuses, or none |
| | `search` | trimmed, ≤ 100 |
| | `from`, `to` | `YYYY-MM-DD` Cairo dates, each optional; when both: `from ≤ to` |

## URL state (each value falls back to its default on its own)

| Route | Parameters (default) |
|---|---|
| `/admin` | `from`, `to` (last 30 Cairo days, today included) |
| `/admin/products` | `search` (none), `categoryId` (none), `active`, `featured`, `lowStock` (none / `true` / `false`), `sort` (`newest`), `page` (1) |
| `/admin/orders` | `status` (none), `search` (none), `from`, `to` (none), `page` (1) |
| `/admin/products/[id]`, `/admin/orders/[id]` | `id`: `^[1-9]\d{0,9}$` ≤ 2³¹−1, else 404 |

Page size is the API default, 20.

## Action result (every admin Server Action and the upload route)

```ts
type AdminActionResult =
  | { ok: true; notice?: string }                  // e.g. "…the product was deactivated."
  | { ok: false; message: string;                   // friendly, never a raw code
      fieldErrors?: Record<string, string>;         // on the form's own field names
      missing?: { variants: boolean; images: boolean }      // productNotReady
      conflict?: { currentStock: number; version: string }  // stockChanged
      sessionEnded?: true }                          // upload route only (actions redirect)
```

## Date conversion (Cairo → UTC)

`cairoDayStartUtc('2026-07-01') = '2026-06-30T21:00:00Z'` (UTC+3 in summer);
`cairoDayStartUtc('2026-12-01') = '2026-11-30T22:00:00Z'` (UTC+2 in winter). A range
`[from, to]` is sent as `from = cairoDayStartUtc(from)`, `to = cairoDayStartUtc(to + 1 day)`.

## Order status actions

| Allowed next status | Button | Confirmation |
|---|---|---|
| Confirmed | Confirm | — |
| Shipped | Ship | — |
| Delivered | Deliver | — |
| Cancelled | Cancel | "Cancel order ORD-…? The items go back to stock." |

Only the statuses in `allowedNextStatuses` get a button; Delivered and Cancelled orders have none.
