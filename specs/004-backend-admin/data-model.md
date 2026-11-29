# Data Model: Backend Admin (004-backend-admin)

**No schema change and no migration in this feature.** Every table, index, rowversion and the
statistics procedure come from 001/003. This document lists the domain behavior added to the
existing entities and the Application contracts.

## Changed: `StoreLimits` (Store.Domain)

| Constant | Value | Used by |
|---|---|---|
| `MaxStock` | 10,000 | `ProductVariant` constructor and `SetStock`; validators |
| `MaxImageDisplayOrder` | 1,000 | `ProductImage.SetDisplayOrder`; validator; cap for a new image's display order |

## Changed: Product

| Member | Rule |
|---|---|
| `static Create(categoryId, name, slug, description, price, isFeatured, now)` | `IsActive = false`, `CreatedAt = now`; name and slug not blank; price > 0 |
| `UpdateDetails(categoryId, name, slug, description, price, isFeatured)` | same guards; never changes `IsActive` or `CreatedAt` |
| `Activate()` / `Deactivate()` | flip `IsActive` (idempotent). Readiness (≥ 1 variant and ≥ 1 image) is checked by the service before `Activate` |

The existing public constructor stays for the seeder (historical data).

## Changed: ProductVariant

| Member | Rule |
|---|---|
| constructor | stock 0 – `MaxStock` |
| `SetStock(value)` | 0 – `MaxStock`, else `DomainException` |
| `RowVersion` | unchanged; exposed to the admin as `version` (base64) and used as the original value on update ([R6](research.md#r6-admin-stock-update-critical-area)) |

SKU for new variants: `P{productId:D3}-{COLOR}-{SIZE}` ([R7](research.md#r7-variant-create)).

## Changed: ProductImage

| Member | Rule |
|---|---|
| `MarkMain()` / `ClearMain()` | set / clear `IsMain` |
| `SetDisplayOrder(value)` | 1 – `MaxImageDisplayOrder` |

**Group** = product + color (or product + no color). Invariants kept by `AdminImageService`:
at most one main image per group; a group with images has exactly one main image (first image
becomes main; deleting the main promotes the next by display order, then id; un-setting the main
directly is refused). Uploaded images have URL `/images/uploads/<guid>.<ext>`; seed images
`/images/products/<file>.jpg`.

## Changed: Category

| Member | Rule |
|---|---|
| `static Create(name, slug, Category? parent)` | `parent` must be top level (`parent.ParentCategoryId == null`), else `DomainException`; name and slug not blank |
| `Rename(name)` | not blank; slug and parent never change |

## Changed: Order

| Member | Rule |
|---|---|
| `Confirm(now)` | Pending → Confirmed |
| `Ship(now)` | Confirmed → Shipped |
| `Deliver(now)` | Shipped → Delivered |
| `Cancel(now)` | Pending or Confirmed → Cancelled (unchanged) |
| `AllowedNextStatuses()` | from the transition table below |
| `static NextStatusesFrom(status)` | same table, for projected (untracked) orders |

Every transition sets `UpdatedAt = now`; any other transition throws `DomainException`.

### Order status transitions

| From | Allowed next |
|---|---|
| Pending | Confirmed, Cancelled |
| Confirmed | Shipped, Cancelled |
| Shipped | Delivered |
| Delivered | — |
| Cancelled | — |

Customer cancel stays Pending-only in `CustomerOrderService` (003). Admin cancel returns stock
(`Restock`) exactly like the customer cancel.

## Application contracts

| Type | Layer | Purpose |
|---|---|---|
| `ShopOptions.LowStockThreshold` | Application/Common | default 3, ≥ 1 (validator fails startup otherwise) |
| `SlugRules` | Application/Common/Slugs | `FromName`, `IsValid`, `ReservedProductSlugs` ([R3](research.md#r3-slugs)) |
| `UtcDates` | Application/Common | query date normalization ([R13](research.md#r13-utc-dates-from-the-query-string)) |
| `IFileStorage` | Application/Common/Storage | `SaveAsync(stream, extension)` → file name; `DeleteAsync(fileName)` |
| `ImageSignatures`, `ImageLimits`, `ProductImageUrls` | Application/Products/Services | content detection, 5 MiB limit, `/images/uploads/` prefix |
| `IDashboardStatsQuery` | Application/Dashboard/Services | calls the 001 procedure ([R12](research.md#r12-dashboard)) |
| `LocalFileStorage`, `UploadsOptions` | Infrastructure/Storage | writes to `Uploads:Path` |
| `DashboardStatsQuery` | Infrastructure/Dashboard | `SqlQuery<string>` + JSON deserialize |

Request/response records per endpoint are listed in [contracts/api.md](contracts/api.md).
