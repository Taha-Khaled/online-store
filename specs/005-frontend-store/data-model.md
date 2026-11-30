# Data Model: Frontend Store (005-frontend-store)

The frontend stores no data of its own except the session cookies. Everything else is the API's
data, typed by hand from [002 api.md](../002-backend-core/contracts/api.md) in
`frontend/src/lib/api/types.ts` (type-only file). Dates arrive as ISO 8601 UTC strings; money as
numbers with 2 decimals.

## API types (from the 002 contract)

| Type | Fields |
|---|---|
| `AuthUser` | `id: number`, `fullName: string`, `email: string`, `role: 'Customer' \| 'Admin'` |
| `AuthResponse` | `accessToken`, `accessTokenExpiresAt`, `refreshToken`, `refreshTokenExpiresAt` (strings), `user: AuthUser` |
| `CategoryNode` | `name`, `slug`, `children: { name, slug }[]` (one level) |
| `ColorSwatch` | `name`, `hexCode` |
| `ProductSummary` | `id`, `name`, `slug`, `price`, `categoryName`, `isFeatured`, `mainImageUrl: string \| null`, `colors: ColorSwatch[]`, `inStock` |
| `PagedResult<T>` | `items: T[]`, `page`, `pageSize`, `totalCount`, `totalPages` |
| `ProductDetails` | `id`, `name`, `slug`, `description`, `price`, `category: { name, slug, parentName }`, `colors: ProductColor[]`, `sizes: { id, name }[]`, `variants: ProductVariant[]` |
| `ProductColor` | `id`, `name`, `hexCode`, `images: { url, isMain }[]` |
| `ProductVariant` | `id`, `colorId`, `sizeId`, `sku`, `inStock`, `maxQuantity` (0–5) |
| `FilterOptions` | `colors: ColorSwatch[]`, `sizes: { name }[]`, `minPrice: number \| null`, `maxPrice: number \| null` |
| `ApiErrorBody` | `code`, `message`, `errors?: Record<string, string[]>`, `details?: unknown` |

## Session (cookies)

Defined in [contracts/session.md](contracts/session.md).

| Field | Source | Kept in |
|---|---|---|
| access token | `AuthResponse.accessToken` | `store_at` |
| access expiry | JWT `exp` claim (decoded, unverified) | — (read from `store_at`) |
| refresh token | `AuthResponse.refreshToken` | `store_rt` |
| user | `AuthResponse.user` | `store_user` (base64url JSON) |

States:

```text
Visitor ──login/register──▶ Active ──access exp − 30 s──▶ Renewing ──ok──▶ Active
   ▲                          │                             │
   │                          └──logout (always clears)─────┤
   └──────────── renewal rejected / refresh expired ◀───────┘
```

- **Active**: `store_at` valid for more than 30 s.
- **Renewing**: `store_rt` present and `store_at` missing or within 30 s of `exp`; handled only in
  the proxy, one refresh per refresh token ([research R3](research.md#r3-single-renewal-per-refresh-token-fr-008-critical)).
- A network error or 5xx during renewal leaves the cookies unchanged and renders that request as a
  visitor.

## Renewal cache (in memory, proxy process)

| Map | Key | Value | Lifetime |
|---|---|---|---|
| `inFlight` | SHA-256 hex of refresh token | `Promise<RenewalResult>` | until the refresh call settles |
| `recent` | same | `{ result: RenewalResult, expiresAt }` | 30 s after settling |

`RenewalResult = { kind: 'renewed', auth: AuthResponse } | { kind: 'rejected' } | { kind: 'failed' }`
(`failed` = network/5xx; never cached).

## Product list query (URL)

| Param | Type | Rule (invalid → default) | Default |
|---|---|---|---|
| `search` | string | trimmed, 1–100 chars | none |
| `category` | slug | `^[a-z0-9]+(-[a-z0-9]+)*$`; unknown on the API → 404 page | none |
| `color` | string, repeatable | 1–50 chars each, duplicates removed | none |
| `size` | string, repeatable | 1–20 chars each, duplicates removed | none |
| `minPrice`, `maxPrice` | number | ≥ 0; both dropped if min > max | none |
| `featured` | `true` | anything else ignored | false |
| `sort` | `newest \| priceAsc \| priceDesc \| nameAsc` | — | `newest` |
| `page` | integer | ≥ 1 | 1 |

Page size is always 12. A `category` in an invalid format (e.g. `Shoes!!`) is dropped like any
other invalid value and all products are shown; a well-formed slug the API does not know shows the
404 page. Canonical URL omits defaults; changing any filter or the sort resets
`page`.

## Variant selection (product page, client state)

| Field | Initial | Rules |
|---|---|---|
| `colorId` | the color of the first in-stock variant, else the first color | images shown are this color's (main first) |
| `sizeId` | none | a size is enabled only if the variant (color, size) exists with `inStock` |
| `quantity` | 1 | 1 ≤ q ≤ `maxQuantity` of the selected variant; without a size, max 1 |

Transitions: choosing a color keeps `sizeId` only if still in stock for the new color (else clears
it) and lowers `quantity` to the new maximum (confirmed spec default).

## Form models (zod)

| Form | Fields and rules (mirror 002 FR-013/FR-014) |
|---|---|
| Register | `fullName` 2–100 trimmed; `email` valid, ≤ 256; `phone` ≤ 20, `^\+?[0-9]+$`; `password` 8–128, ≥ 1 letter (`\p{L}`), ≥ 1 digit (`\p{Nd}`) |
| Login | `email` required; `password` required, ≤ 128 |

Server Action result: `{ ok: false, formError?: string, fieldErrors?: Partial<Record<field, string>> }`
or a redirect.
