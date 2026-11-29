# API Contract: Backend Admin

Base path `/api/admin`, JSON camelCase, dates ISO 8601 UTC, enums as names. Every endpoint
requires `Authorization: Bearer <accessToken>` of an **Admin**: no/invalid token → 401
`unauthorized`; any other role → 403 `forbidden`. Errors use the 003 shape
(`code`, `message`, optional `errors`, optional `details`).

## Errors added

| Code | Status | Details |
|---|---|---|
| `slugAlreadyExists` | 409 | — |
| `productNotReady` | 409 | `{ "hasVariants": bool, "hasImages": bool }` |
| `variantAlreadyExists` | 409 | — |
| `stockChanged` | 409 | `{ "variantId", "stock", "version" }` |
| `variantInUse` | 409 | — |
| `invalidImage` | 400 | — |
| `imageNotFound` | 404 | — |
| `imageConflict` | 409 | — |
| `categoryInUse` | 409 | — |
| `invalidStatusTransition` | 409 | `{ "status", "allowedNextStatuses": [] }` |

Existing codes reused: `validationFailed` (400, field errors), `productNotFound`,
`variantNotFound`, `categoryNotFound`, `orderNotFound` (404), `orderConflict` (409).
Path ids that do not exist → 404; ids in a body that do not exist or break a rule → 400
`validationFailed` with the field name.

## Lookups

### `GET /api/admin/lookups` → 200

```json
{ "colors": [ { "id": 1, "name": "Black", "hex": "#000000" } ],
  "sizes": [ { "id": 1, "name": "XS", "displayOrder": 1 } ],
  "categories": [ { "id": 1, "name": "Men", "slug": "men",
                    "children": [ { "id": 4, "name": "T-Shirts", "slug": "men-t-shirts" } ] } ] }
```

Colors by name, sizes by display order, categories and children by name.

## Products

### `GET /api/admin/products` → 200 `Paged<AdminProductListItem>`

Query: `search`, `categoryId`, `active` (bool), `featured` (bool), `lowStock` (bool),
`sort` (`newest` default, `nameAsc`, `nameDesc`, `priceAsc`, `priceDesc`), `page` (1),
`pageSize` (20, max 100). Unknown sort, page < 1 or page size outside 1–100 → 400.

```json
{ "items": [ { "id": 1, "name": "Classic Cotton T-Shirt", "slug": "classic-cotton-t-shirt",
               "category": { "id": 4, "name": "T-Shirts" }, "price": 350.00,
               "isActive": true, "isFeatured": true, "variantCount": 12, "totalStock": 87,
               "mainImageUrl": "/images/products/classic-cotton-t-shirt-black.jpg",
               "hasLowStock": true } ],
  "page": 1, "pageSize": 20, "totalCount": 18, "totalPages": 1 }
```

### `GET /api/admin/products/{id}` → 200 `AdminProductDetails` · 404 `productNotFound`

```json
{ "id": 19, "name": "Test Hoodie", "slug": "test-hoodie", "description": "",
  "price": 500.00, "category": { "id": 4, "name": "T-Shirts", "parentName": "Men" },
  "isActive": false, "isFeatured": false, "createdAt": "2026-11-26T10:00:00Z",
  "variants": [ { "id": 178, "colorId": 1, "colorName": "Black", "sizeId": 3, "sizeName": "M",
                  "sku": "P019-BLACK-M", "stock": 10, "version": "AAAAAAAAB9E=" } ],
  "images": [ { "id": 38, "url": "/images/uploads/3f2b...e1.png", "colorId": 1,
                "colorName": "Black", "displayOrder": 1, "isMain": true } ] }
```

### `POST /api/admin/products` → 201 `AdminProductDetails`

```json
{ "name": "Test Hoodie", "slug": null, "description": "Warm hoodie", "price": 500,
  "categoryId": 4, "isFeatured": false }
```

`Location: /api/admin/products/{id}`. New products are inactive. Errors: 400 (name 2–200, slug
form / `filters`, description ≤ 2000, price > 0 and ≤ 1,000,000 with ≤ 2 decimals, category
unknown or top level, name with no letters or digits), 409 `slugAlreadyExists`.

### `PUT /api/admin/products/{id}` → 200 `AdminProductDetails`

Same body and rules as create; an omitted/null `slug` keeps the current slug. 404
`productNotFound`.

### `PATCH /api/admin/products/{id}/status` → 200 `AdminProductDetails`

```json
{ "active": true }
```

409 `productNotReady` when activating without a variant or an image. Idempotent.

## Variants

### `POST /api/admin/products/{id}/variants` → 201 `AdminVariant`

```json
{ "colorId": 1, "sizeId": 3, "stock": 10 }
```

Returns one element of `variants` above. Errors: 404 `productNotFound`; 400 (unknown color/size,
stock outside 0–10,000); 409 `variantAlreadyExists`.

### `PUT /api/admin/variants/{id}` → 200 `AdminVariant`

```json
{ "stock": 15, "version": "AAAAAAAAB9E=" }
```

Errors: 404 `variantNotFound`; 400 (stock range, missing/invalid version); 409 `stockChanged`:

```json
{ "code": "stockChanged", "message": "The stock changed since you loaded it.",
  "details": { "variantId": 178, "stock": 8, "version": "AAAAAAAAB+Q=" } }
```

### `DELETE /api/admin/variants/{id}` → 204

Removes the variant from every cart; deactivates the product if it was its last variant and it
was active. A stock change made meanwhile does not block the delete (it is retried). Errors: 404
`variantNotFound`; 409 `variantInUse`; 409 `stockChanged` (the variant kept changing during 3
attempts; same details as above).

## Images

### `POST /api/admin/products/{id}/images` → 201 `AdminImage` (multipart/form-data)

Fields: `file` (required, JPEG/PNG/WebP by content, 1 byte – 5 MiB), `colorId` (optional),
`isMain` (optional, default false). Returns one element of `images` above;
`Location: /api/admin/products/{id}`. Errors: 404 `productNotFound`; 400 `invalidImage`;
400 `colorId` not used by the product's variants; 409 `imageConflict` (the group's images kept
changing during 3 attempts; the uploaded file is removed).

The file is served at `GET /images/uploads/<file>` (public, no token).

### `PATCH /api/admin/images/{id}` → 200 `AdminImage`

```json
{ "isMain": true, "displayOrder": 2 }
```

At least one field. `isMain: false` on the group's main image → 400 (`isMain`); display order
1–1,000. 404 `imageNotFound`; 409 `imageConflict` (images of the group kept changing during 3
attempts).

### `DELETE /api/admin/images/{id}` → 204

Deletes the uploaded file (never a seed file), promotes the next main image, deactivates the
product if it was its last image and it was active. 404 `imageNotFound`; 409 `imageConflict`
(as above).

## Categories

### `POST /api/admin/categories` → 201 `AdminCategory`

```json
{ "name": "Hoodies", "parentId": 1 }
```

```json
{ "id": 13, "name": "Hoodies", "slug": "men-hoodies", "parentId": 1 }
```

Errors: 400 (name 2–100, no letters/digits, parent unknown or not top level), 409
`slugAlreadyExists`.

### `PUT /api/admin/categories/{id}` → 200 `AdminCategory`

```json
{ "name": "Hoodies & Sweatshirts" }
```

Slug and parent unchanged. 404 `categoryNotFound`; 400 name.

### `DELETE /api/admin/categories/{id}` → 204

409 `categoryInUse` (has products or children); 404 `categoryNotFound`.

## Orders

### `GET /api/admin/orders` → 200 `Paged<AdminOrderSummary>`

Query: `status` (status name), `search` (order number or customer email), `from`, `to` (UTC;
`from` inclusive, `to` exclusive; `from` < `to`), `page` (1), `pageSize` (20, max 100).

```json
{ "items": [ { "id": 8, "orderNumber": "ORD-0008", "status": "Pending",
               "customerName": "Demo Customer", "customerEmail": "customer@store.local",
               "itemCount": 1, "total": 750.00, "createdAt": "2026-11-25T09:00:00Z" } ],
  "page": 1, "pageSize": 20, "totalCount": 8, "totalPages": 1 }
```

### `GET /api/admin/orders/{id}` → 200 `AdminOrderDetails` · 404 `orderNotFound`

```json
{ "id": 8, "orderNumber": "ORD-0008", "status": "Pending",
  "createdAt": "...", "updatedAt": "...",
  "customer": { "id": 2, "fullName": "Demo Customer", "email": "customer@store.local",
                "phone": "+201000000000" },
  "shippingName": "...", "shippingPhone": "...", "city": "Cairo", "addressLine": "...",
  "notes": null,
  "items": [ { "productVariantId": 3, "productName": "Classic Cotton T-Shirt", "colorName": "Black",
               "sizeName": "L", "unitPrice": 350.00, "quantity": 2, "lineTotal": 700.00 } ],
  "subtotal": 700.00, "shippingFee": 50.00, "total": 750.00,
  "allowedNextStatuses": [ "Confirmed", "Cancelled" ] }
```

### `PATCH /api/admin/orders/{id}/status` → 200 `AdminOrderDetails`

```json
{ "status": "Confirmed" }
```

Errors: 400 (unknown status name or a number); 404 `orderNotFound`; 409
`invalidStatusTransition`; 409 `orderConflict` (3 conflicting attempts). Cancelling returns
stock.

## Dashboard

### `GET /api/admin/dashboard?from=&to=` → 200

Defaults: `to` = now, `from` = `to` − 30 days. 400 when `from` ≥ `to` or the range exceeds 366
days. The low-stock threshold is `Shop:LowStockThreshold` (never a query value).

```json
{ "from": "2026-10-27T10:00:00Z", "to": "2026-11-26T10:00:00Z",
  "totalRevenue": 5200.00, "totalOrders": 8,
  "ordersByStatus": { "pending": 2, "confirmed": 1, "shipped": 1, "delivered": 3, "cancelled": 1 },
  "bestSellers": [ { "productId": 1, "productName": "Classic Cotton T-Shirt", "unitsSold": 4 } ],
  "lowStockVariants": [ { "variantId": 2, "productName": "Classic Cotton T-Shirt",
                          "colorName": "Black", "sizeName": "M", "sku": "MTS-001-BLK-M",
                          "stock": 1 } ] }
```

Field rules: [001 sp_GetDashboardStats contract](../../001-database/contracts/sp_GetDashboardStats.md).
