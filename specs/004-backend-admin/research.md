# Research: Backend Admin (004-backend-admin)

All decisions below are either given by the developer in the `/speckit-plan` input or derived from
the existing 002/003 code. No open questions remain.

## R1. Domain rules

- **Decision**:
  - `Product.Create(categoryId, name, slug, description, price, isFeatured, now)` → always
    inactive. `UpdateDetails(categoryId, name, slug, description, price, isFeatured)`,
    `Activate()`, `Deactivate()`. Guards: non-empty name and slug, price > 0. The public
    constructor stays for the seeder (historical data, like `Order.CreateHistorical`).
  - `ProductVariant.SetStock(value)`: 0 ≤ value ≤ `StoreLimits.MaxStock` (10,000). The constructor
    applies the same range check.
  - `ProductImage.MarkMain()`, `ClearMain()`, `SetDisplayOrder(value)` (1 ≤ value ≤
    `StoreLimits.MaxImageDisplayOrder` = 1,000).
  - `Category.Create(name, slug, Category? parent)`: refuses a parent that has its own parent
    (one level of nesting, 001 FR-005). `Rename(name)`.
  - `Order.Confirm(now)`, `Ship(now)`, `Deliver(now)` next to `Cancel(now)`. One private
    transition table is the single source of truth; `AllowedNextStatuses()` (instance) and
    `Order.NextStatusesFrom(status)` (static, used after an `AsNoTracking` projection) read it.
    Every transition sets `UpdatedAt`.
  - Every broken rule throws `DomainException`; services translate it to the operation's code
    (`invalidStatusTransition`, 400 validation) as in 003 R1.
- **Rationale**: constitution I ("`Order` owns its status transitions"; rules in Domain). The
  readiness check needs counts the entity does not load, so the service checks it and the entity
  only flips the flag (developer decision).
- **Alternatives**: a generic `Order.ChangeStatus(target)` — rejected; named methods read better
  and match `Cancel`. Loading all variants/images to check readiness inside `Product` — rejected
  (two `Any` queries are cheaper).

## R2. Admin-only authorization

- **Decision**: add `Policies.AdminOnly` (authenticated + role `Admin`) next to `CustomerOnly`;
  every controller in `Store.API/Controllers/Admin/` has `[Authorize(Policy = Policies.AdminOnly)]`
  at class level. A reflection test asserts that every controller under that namespace carries
  the policy, so a new admin controller cannot ship open.
- **Rationale**: constitution III (role-based authorization on every admin endpoint); same
  mechanism and same 401/403 shapes as 003 R2.

## R3. Slugs

- **Decision**: `Application/Common/Slugs/SlugRules.cs` (`SlugRules`, so the class name does not
  clash with its `Slugs` namespace):
  - `FromName(name)`: Unicode-normalize (FormD) and drop accents, lowercase invariant, replace
    every run of characters outside `a–z0–9` with one `-`, trim `-`. May return an empty string
    (the caller reports 400).
  - `IsValid(slug)`: `^[a-z0-9]+(-[a-z0-9]+)*$`, length ≤ 200.
  - `ReservedProductSlugs = ["filters"]`.
  - Category slug: top level `FromName(name)`; child `parent.Slug + "-" + FromName(name)`
    (`men-hoodies`), the same shape as the seed.
- **Uniqueness**: check first (409 `slugAlreadyExists`); the unique index is the safety net. On a
  `DbUpdateException` the service re-checks the slug and returns 409 if it now exists, otherwise
  rethrows (same re-check as the 002 register race; no SQL Server error numbers in Application).
- **Alternatives**: appending `-2` on collision — rejected, the spec requires 409.

## R4. Admin product list and details

- **Decision**: `AdminProductService` with `AsNoTracking` projections.
  - Filters: `search` (name, slug or any variant SKU, lowercased `Contains`, parameterized as in
    002), `categoryId`, `active`, `featured`, `lowStock` (`Variants.Any(v => v.Stock >= 1 &&
    v.Stock <= threshold)`).
  - Sort: `AdminProductSort` enum `Newest`, `NameAsc`, `NameDesc`, `PriceAsc`, `PriceDesc`, each
    ending with `Id` as tiebreaker.
  - Item: variant count, `Sum(Stock)`, `HasLowStock`, main image URL by the public rule (main
    images, lowest display order, then id — 002 FR-039).
  - Details: variants ordered by color name then size display order, each with `version`
    (rowversion bytes, serialized as base64 by System.Text.Json); images ordered by color, display
    order, id.
- **Sort/status binding**: admin query and body enum values are bound as **strings** and checked
  by FluentValidation `IsEnumName(..., caseSensitive: false)`, then parsed in the service. Numbers
  and unknown names → 400 field error. This keeps the 002 `ProductSortModelBinder` untouched.
- **Threshold**: `ShopOptions.LowStockThreshold` (default 3, ≥ 1, validated at startup) shared
  by the list and the dashboard (spec FR-005).

## R5. Product create / update / status

- **Decision**:
  - Validator: name 2–200 (trimmed), slug optional (`SlugRules.IsValid`, not reserved), description
    ≤ 2000 (null → empty), price > 0, ≤ 1,000,000, at most 2 decimals, `categoryId` > 0.
  - Service: category must exist and have a parent → otherwise 400 field error `categoryId`
    (body ids → 400, spec assumption). Slug = given or `FromName(name)`; empty → 400 `name`.
  - Update: an omitted slug keeps the current slug. Slug uniqueness ignores the product itself.
  - Status: `PATCH .../status { "active": bool }`. Activate: `Variants.Any()` and `Images.Any()`
    or 409 `productNotReady`; already active → 200, no change. Deactivate: always allowed.
- **Rationale**: cart prices and inactive items already follow the current product row (003),
  so a price change or deactivation needs no extra work in carts.

## R6. Admin stock update (critical area)

**Problem**: the admin's form shows stock 10. Meanwhile a customer buys 2 (stock 8). The admin
types 15 and saves. A plain `UPDATE ... SET Stock = 15` would silently hide the 2 sold units.

- **Decision** (`AdminVariantService.SetStockAsync(variantId, request)`):
  1. Validate: `stock` 0–10,000, `version` present and 8 bytes (a rowversion).
  2. Load the variant **tracked**. Missing → 404 `variantNotFound`.
  3. If `variant.RowVersion` ≠ `request.Version` → 409 `stockChanged` at once (fast path; also
     covers a stale token whose value equals the current stock, where EF would send no UPDATE and
     so check nothing).
  4. Set the client token as the original value:
     `db.Entry(variant).Property(v => v.RowVersion).OriginalValue = request.Version`, call
     `variant.SetStock(request.Stock)`, `SaveChangesAsync`. EF emits
     `UPDATE ... SET Stock = @p WHERE Id = @id AND RowVersion = @clientToken`.
  5. `DbUpdateConcurrencyException` (a checkout/cancel committed between step 2 and step 4) →
     clear the tracker, re-read stock and version `AsNoTracking` → 409 `stockChanged` with
     `details { variantId, stock, version }`. If the variant is gone → 404 `variantNotFound`.
  6. Success → 200 with the variant (new `version`).
- **No retry**: the admin decides again with the current number (spec FR-015).
- **Why it is safe**: checkout and cancel (003 R5/R6) also save variants with the rowversion, so
  whichever writes second sees a conflict: an admin save after a sale is refused; a sale after an
  admin save is retried by checkout against the new stock. Stock never ends below what was sold.
- **Alternatives**: "add/subtract delta" endpoint — rejected, the spec sets an absolute value;
  `IDbContextTransaction` with `UPDLOCK` — rejected, the rowversion already gives the guarantee
  without raw SQL.

## R7. Variant create

- **Decision**: product must exist (404 `productNotFound`); color and size must exist (400 field
  errors); `(product, color, size)` exists → 409 `variantAlreadyExists` (re-check after a
  `DbUpdateException`, R3). SKU = `"P" + productId.ToString("D3") + "-" + COLOR + "-" + SIZE`,
  color and size names uppercased with non-alphanumerics removed (`P019-BLACK-M`). Colors and
  sizes are static seed data (names ≤ 6 characters), so the SKU stays well below 50 characters;
  seeded SKUs keep the 001 format and cannot collide (they never start with `P` + digit).
- **Rationale**: the product id is known before the variant is created (product exists already),
  so no second save is needed.

## R8. Variant delete vs. checkout

- **Decision**: steps 1–6 run inside `ConcurrencyRetry.RunAsync` (003, 3 attempts, clean tracker,
  own transaction per attempt), so every attempt re-reads and re-checks:
  1. Load the variant tracked with its product. Missing → 404 `variantNotFound`.
  2. `OrderItems.Any(i => i.ProductVariantId == id)` → 409 `variantInUse`.
  3. Remove the variant. Cart lines go with it through the existing cascade foreign key
     (`CartItems → ProductVariants ON DELETE CASCADE`).
  4. If the product is active and has no other variant → `product.Deactivate()`.
  5. One `SaveChangesAsync` (one transaction for the delete and the deactivation).
  6. `DbUpdateException` (a checkout inserted an order item between 2 and 5; the restrict foreign
     key refuses the delete) → re-check step 2 → 409 `variantInUse`; otherwise rethrow.
  7. `DbUpdateConcurrencyException` (the variant row changed after step 1: a sale, a cancel or an
     admin stock save; the delete is guarded by the variant's rowversion) → the next attempt
     re-reads: gone → 404 `variantNotFound`; now ordered → 409 `variantInUse`; otherwise delete
     again (a stock change does not block a delete). All 3 attempts conflicting → 409
     `stockChanged` with the current `{ variantId, stock, version }`. Never a 500 (spec SC-003).
- **The other order**: if the delete commits first, the racing checkout's variant UPDATE affects
  0 rows → `DbUpdateConcurrencyException` → 003 retry → cart line already gone → `cartEmpty` /
  `cartChanged`. Never a 500.
- **Test**: a `SaveChangesInterceptor` (`SavingChangesAsync`) on the admin's context inserts an
  order item for the variant through a second context just before the delete is sent; further
  interceptor cases change the stock once (delete succeeds on the next attempt), delete the
  variant (404) and change the stock before every attempt (409 `stockChanged`).

## R9. Images

- **Storage**: `IFileStorage` (Application) with `SaveAsync(Stream content, string extension)` →
  generated file name `"{Guid:N}{extension}"` (written with `FileMode.CreateNew`), and
  `DeleteAsync(string fileName)` (accepts only a plain file name: `Path.GetFileName(name) == name`,
  no-op if missing). `LocalFileStorage` (Infrastructure) writes into `UploadsOptions.Path`.
- **Content check**: `ImageSignatures.Detect(ReadOnlySpan<byte> header)` in Application reads the
  first 12 bytes: JPEG `FF D8 FF` → `.jpg`; PNG `89 50 4E 47 0D 0A 1A 0A` → `.png`; WebP `RIFF`
  + 4 bytes + `WEBP` → `.webp`. Anything else → 400 `invalidImage`. The file name and declared
  content type are ignored. No new package.
- **Size**: `ImageLimits.MaxBytes` = 5 MiB (5,242,880 bytes). Empty or larger → 400
  `invalidImage`. The upload action has `[RequestSizeLimit(MaxBytes + 64 KiB)]` and
  `[RequestFormLimits(MultipartBodyLengthLimit = MaxBytes + 64 KiB)]`, so huge bodies are cut off
  while reading. An `ImageUploadLimitFilter` (resource filter, runs before model binding) reads
  the form and turns a limit failure (`InvalidDataException` / `BadHttpRequestException`) into
  400 `invalidImage`; any other failure keeps the normal path.
- **Application request**: the controller maps `IFormFile` to
  `UploadImageRequest(Stream Content, long Length, int? ColorId, bool IsMain)`, so Application has
  no ASP.NET dependency. The form stream is seekable; the service reads the header, then rewinds.
- **Upload algorithm**: product exists (404) → length and signature check → color used by the
  product's variants (400 `colorId`) → write file → in one save: if the group (product + color)
  has no image, or `isMain` is true, clear the current main and mark the new image main; display
  order = max in group + 1 (or 1), capped at `StoreLimits.MaxImageDisplayOrder` → on any exception
  after the file was written, delete the file and rethrow.
- **Patch**: `{ "isMain": bool?, "displayOrder": int? }`, at least one present. `isMain: true` →
  move the main flag; `isMain: false` on the group's main → 400 field error `isMain`; on a non-main
  image → no change.
- **Delete**: remove record; if it was main, promote the next image in its group (lowest display
  order, then id); if it was the product's last image and the product is active, deactivate it;
  one save. After commit, if the URL starts with `/images/uploads/`, delete the file; failure →
  `LogWarning` with image id, product id and exception type only. Seed URLs
  (`/images/products/...`) never touch the disk.
- **Serving**: `UploadsOptions { Path }` (section `Uploads`), default `<ContentRoot>/Uploads` via
  `PostConfigure` (like `Seed:ImagesPath`); the folder is created at startup. `UseUploadedImages()`
  serves it at `/images/uploads` with `UseStaticFiles`: `PhysicalFileProvider`, a
  `FileExtensionContentTypeProvider` limited to `.jpg`, `.png`, `.webp`, `ServeUnknownFileTypes =
  false`, no directory browsing, and `X-Content-Type-Options: nosniff` in `OnPrepareResponse`.
  `Uploads/` is added to `backend/.gitignore`. The URL prefix is one constant in Application
  (`ProductImageUrls.UploadsPrefix`) used by the service and the API.
- **Accepted race**: two uploads marked main for the same group at the same moment could leave
  two main images; there is one admin and the public rule (lowest display order) still shows one.
  No new unique index (no migration in this feature).

## R10. Categories

- **Decision**: `AdminCategoryService`.
  - Create: parent must exist and be top level → else 400 field `parentId` (the domain refuses it
    too). Slug per R3; uniqueness 409 `slugAlreadyExists` with re-check after `DbUpdateException`.
  - Rename: name 2–100; slug and parent unchanged.
  - Delete: `Products.Any(p => p.CategoryId == id)` or `Categories.Any(c => c.ParentCategoryId ==
    id)` → 409 `categoryInUse`; the restrict / no-action foreign keys are the safety net, with
    the same re-check after a `DbUpdateException`.
- **Lookups**: `AdminLookupService.GetAsync()` returns colors (by name), sizes (by display order)
  and the category tree (top level by name, children by name), all `AsNoTracking`.

## R11. Admin orders

- **List**: `AdminOrderListQuery { Status, Search, From, To, Page = 1, PageSize = 20 }`;
  validator: `Status` `IsEnumName`, page ≥ 1, page size 1–100, `From < To` when both are given.
  Search: lowercased `Contains` on `OrderNumber` or `User.Email`. Order: `CreatedAt` desc, `Id`
  desc.
- **Details**: projection to `AdminOrderDetailsResponse` (order fields + `User.FullName`,
  `User.Email`, `User.Phone`), then `AllowedNextStatuses = Order.NextStatusesFrom(status)` in
  memory.
- **Status change** (`AdminOrderService.ChangeStatusAsync(orderId, request)`), inside
  `ConcurrencyRetry.RunAsync` (003, 3 attempts, clean tracker, own transaction):
  1. Load the order tracked; when the target is `Cancelled`, `Include(Items).ThenInclude(Variant)`.
     Missing → 404 `orderNotFound`.
  2. If the target is not in `AllowedNextStatuses()` → 409 `invalidStatusTransition` (not
     retried).
  3. Call `Confirm`/`Ship`/`Deliver`/`Cancel`; for `Cancel`, `Restock` every item.
  4. `SaveChangesAsync`: guarded by `Orders.RowVersion` (and variant rowversions on cancel).
  5. Conflict → next attempt re-reads and re-checks step 2. All 3 conflict → 409 `orderConflict`.
- **Admin confirm vs. customer cancel (AC 11)**: both update the same order row with its
  rowversion. The second to save conflicts, re-reads: the admin sees Cancelled → 409
  `invalidStatusTransition`; the customer sees Confirmed → 409 `orderCannotBeCancelled`. Stock is
  returned only by the cancel that committed, so at most once.

## R12. Dashboard

- **Decision**: `IDashboardStatsQuery.GetAsync(fromUtc, toUtc, threshold)` (Application),
  `DashboardStatsQuery` (Infrastructure):
  `SqlQuery<string>($"EXEC dbo.sp_GetDashboardStats @FromUtc = {from}, @ToUtc = {to},
  @LowStockThreshold = {threshold}").ToListAsync()` → single row → `JsonSerializer.Deserialize`
  into `DashboardResponse` (web defaults). Same call shape as the 001 `DashboardStatsTests`.
- **Range**: `AdminDashboardService` fills defaults from `TimeProvider` (`to` = now, `from` =
  `to` − 30 days; only one given → the other defaults), then runs `DashboardRangeValidator`
  (FluentValidation, constitution API Conventions) on the resolved range: `from < to` and
  `to − from ≤ 366 days` (400 field errors). Threshold from `ShopOptions.LowStockThreshold`.
- **Exclusive end in tests**: ORD-0008 is seeded at exactly the seed time and the test clock does
  not move by itself, so the default range `[now − 30 days, now)` excludes it. Tests advance the
  clock by 1 minute for the AC 12 numbers and keep one case at the seed time (7 orders).
- **Rationale**: `SqlQuery` lives in the relational package Application does not reference (same
  reason as the 003 order number generator); interpolated parameters only (constitution III).

## R13. UTC dates from the query string

- **Decision**: `from`/`to` query values bind as `DateTime?`. `UtcDates.Normalize(value)`: `Local`
  kind (a value with an offset, which model binding converts to local time) → `ToUniversalTime()`;
  `Unspecified` (no offset) → treated as UTC. Used by the order list and the dashboard.
- **Rationale**: the server may not run in UTC (MonsterASP.NET); all comparisons must be in UTC
  (constitution V).

## R14. Error codes and details

New constants in `ErrorCodes` (spec FR-042):

| Code | Status | Details |
|---|---|---|
| `slugAlreadyExists` | 409 | — |
| `productNotReady` | 409 | `{ "hasVariants", "hasImages" }` |
| `variantAlreadyExists` | 409 | — |
| `stockChanged` | 409 | `{ "variantId", "stock", "version" }` |
| `variantInUse` | 409 | — |
| `invalidImage` | 400 | — |
| `imageNotFound` | 404 | — |
| `categoryInUse` | 409 | — |
| `invalidStatusTransition` | 409 | `{ "status", "allowedNextStatuses" }` |

Other 400s (`categoryId`, `parentId`, `colorId`, `sizeId`, slug rules, ranges) are
`validationFailed` with field errors.

## R15. Logging

Metadata only (constitution / global rules): admin user id, product/variant/image/category/order
ids, order number, old → new status, stock old → new, file size, detected type, attempt count,
outcome code. Never customer names, emails, phones, addresses, notes, or uploaded file names.

## R16. Tests

- **API tests** (`Store.API.Tests`, one seeded database per class; classes that change seed data
  or run parallel requests get their own factory): one class per area, mapped to the acceptance
  criteria in [plan.md](plan.md#acceptance-criteria--tests).
- **Uploads in tests**: the factory sets `Uploads:Path` to a unique temp folder and deletes it on
  dispose. `TestImages` builds byte arrays in code: PNG/JPEG/WebP signature + padding to the wanted
  size (100 KB, exactly 5 MiB, 6 MB), a text payload named `.jpg`, an empty file.
- **Concurrency**:
  - stock update vs. checkout: deterministic (load → checkout → save with old token);
  - admin confirm vs. customer cancel: fired in parallel with a barrier, run ≥ 5 times before
    committing, asserting exactly one success and stock returned at most once;
  - variant delete vs. order saved in between: `SaveChangesInterceptor` in
    `Store.Infrastructure.Tests`;
  - admin status change on a stale order read: like 003 `CancelOrderRaceTests`.
- **Upload cleanup** (FR-025): `ImageUploadCleanupTests` with a throwing `SaveChangesInterceptor`
  proves the written file is removed.
- **Logs** (SC-006): a confirm and a cancel run with the `ListLogger` fixture; no captured entry
  contains the customer's name, email, phone, address or notes.
- **Domain tests**: `ProductTests`, `CategoryTests`, `ProductImageTests`, extended
  `ProductVariantTests` and `OrderTests` (every allowed and refused transition).
- **Unit tests**: `SlugRules`, `ImageSignatures`, `UtcDates`, `ShopOptionsValidator` (threshold).
- **Guard test**: every controller in `Store.API.Controllers.Admin` has the `AdminOnly` policy.
- **Coverage**: ≥ 80% line and branch on changed code with `backend/coverage.runsettings`.
