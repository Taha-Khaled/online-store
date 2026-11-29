---

description: "Task list for 004-backend-admin: Catalog, Orders & Dashboard"
---

# Tasks: Backend Admin — Catalog, Orders & Dashboard

**Input**: Design documents from `/specs/004-backend-admin/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/api.md](contracts/api.md), [quickstart.md](quickstart.md)

**Tests**: Required (developer's rules; constitution Quality Gates: order transition tests and
dashboard results against seed data; 80% line and branch coverage on changed code). Within each
story the implementation task comes first and its test task follows, so every commit builds.

**Work items**: each task ID is the work item, written `#F004-<task>`
(e.g. `feat #F004-T015 add variant create`). Exactly one task per commit; a task with no code change
produces no commit. Commits outside this list use `#F004`. The PR into `develop` includes
`Closes #8`. `tasks.md` `[X]` marks are committed once at the end (`docs #F004 ...`).

**Critical areas** (constitution "AI-Assisted Development"): variants and stock (T015, T031, T033),
concurrency (T028, T031, T033) and order transitions (T024, T028) need an explanation of the
implementation in the report, alongside their tests.

**Layout** (constitution 1.7.4): every Application feature folder has `Requests/`, `Responses/`,
`Validators/` and `Services/`; namespaces follow the folders. Admin services are named `Admin*`;
admin controllers live in `backend/src/Store.API/Controllers/Admin/` with
`[Authorize(Policy = Policies.AdminOnly)]` at class level.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US7)
- Paths are relative to the repository root; backend code lives under `backend/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Configuration shared by the product list and the dashboard

- [X] T001 Add `LowStockThreshold` (default 3) to `backend/src/Store.Application/Common/ShopOptions.cs` and extend `ShopOptionsValidator` (≥ 1, message names `Shop:LowStockThreshold`, failures for both keys reported together); add `"LowStockThreshold": 3` to the `Shop` section of `backend/src/Store.API/appsettings.json` (data-model.md ShopOptions.LowStockThreshold; research R4)
- [X] T002 Extend `backend/tests/Store.Infrastructure.Tests/Shop/ShopOptionsValidatorTests.cs` (1 and 3 pass; 0 and −1 fail naming `Shop:LowStockThreshold`; default is 3) and add a case to `backend/tests/Store.API.Tests/StartupTests.cs`: `Shop:LowStockThreshold = 0` stops startup naming the key

**Checkpoint**: build green; all 001–003 tests pass

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Error codes, admin policy, test client and shared helpers used by every story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 Admin plumbing: the 9 codes of research R14 in `backend/src/Store.Application/Common/Errors/ErrorCodes.cs`; `Policies.AdminOnly` (authenticated + role `Admin`) registered in `AddStorePolicies` in `backend/src/Store.API/Authorization/Policies.cs` (research R2); `backend/tests/Store.API.Tests/Fixtures/AdminClient.cs` (logs in as `admin@store.local`, typed GET/POST/PUT/PATCH/DELETE helpers, multipart upload helper, reads `details` of an error) reusing `ShoppingClient` for customer steps
- [X] T004 Write the admin guard test `backend/tests/Store.API.Tests/AdminControllerPolicyTests.cs` (reflection over the `Store.API` assembly, research R2): every controller in namespace `Store.API.Controllers.Admin` has a class-level `[Authorize(Policy = Policies.AdminOnly)]` and no `[AllowAnonymous]` on the class or any action; every controller whose route starts with `api/admin` is in that namespace (so a misplaced admin controller is caught too); every action route of those controllers starts with `api/admin`. It passes while the namespace is empty and fails in the commit that adds an admin controller without the policy
- [X] T005 [P] Create `backend/src/Store.Application/Common/Slugs/SlugRules.cs` per research R3: `FromName` (FormD, accents dropped, lowercase invariant, runs of non `a–z0–9` → one `-`, trimmed; may return empty), `IsValid` (`^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 200), `ReservedProductSlugs = ["filters"]`, `ForChildCategory(parentSlug, name)`
- [X] T006 [P] Write `backend/tests/Store.Infrastructure.Tests/Common/SlugRulesTests.cs`: "Test Hoodie" → `test-hoodie`; "  T-Shirts & Tops!! " → `t-shirts-tops`; "Café" → `cafe`; "!!!" → empty; child `men` + "Hoodies" → `men-hoodies`; `IsValid` accepts `a-1`, rejects `A`, `a--b`, `-a`, `a-`, 201 characters; `filters` is reserved
- [X] T007 [P] Create `backend/src/Store.Application/Common/UtcDates.cs` per research R13 (`Normalize(DateTime?)`: `Local` → `ToUniversalTime()`, `Unspecified` → `SpecifyKind(Utc)`, `Utc` unchanged, null stays null)
- [X] T008 [P] Write `backend/tests/Store.Infrastructure.Tests/Common/UtcDatesTests.cs` covering the three kinds and null

**Checkpoint**: codes, policy and helpers ready; full suite green

---

## Phase 3: User Story 1 - Admin builds a sellable product (Priority: P1) 🎯 MVP

**Goal**: create a product, add a variant, upload an image, activate it; it appears in the public
catalog.

**Independent Test**: as the admin on a fresh seeded database: create "Test Hoodie", activate (409),
add Black/M, upload a PNG, activate (200), `GET /api/products/test-hoodie` → 200.

### Implementation for User Story 1

- [X] T009 [US1] Add to `backend/src/Store.Domain/Entities/Product.cs`: `static Create(...)`, `UpdateDetails(...)`, `Activate()`, `Deactivate()` per data-model.md "Changed: Product" (data-model.md Product.IsActive: always false on create; Product.Price > 0; Product.Name, Product.Slug not blank); the public constructor stays for the seeder
- [X] T010 [US1] Write `backend/tests/Store.Domain.Tests/Entities/ProductTests.cs`: `Create` → inactive with `CreatedAt = now`; blank name/slug and price 0/negative throw; `UpdateDetails` changes fields but never `IsActive`/`CreatedAt`; `Activate`/`Deactivate` flip the flag and are idempotent
- [X] T011 [US1] Lookups (spec FR-003, research R10): `backend/src/Store.Application/Lookups/Responses/LookupsResponse.cs` (colors, sizes, category tree records), `backend/src/Store.Application/Lookups/Services/AdminLookupService.cs` (`AsNoTracking` projections; colors by name, sizes by display order, top-level categories and children by name), registration in `backend/src/Store.Application/DependencyInjection.cs`, `backend/src/Store.API/Controllers/Admin/AdminLookupsController.cs` (`GET /api/admin/lookups`) per contracts/api.md
- [X] T012 [US1] Write `backend/tests/Store.API.Tests/AdminLookupsTests.cs`: 8 colors with hex, 14 sizes in display order, 3 top-level categories each with 3 children and their slugs
- [X] T013 [US1] Product create, details and status (spec FR-006–FR-009, FR-011; research R4, R5): `SaveProductRequest` and `SetProductStatusRequest` in `backend/src/Store.Application/Products/Requests/`; `SaveProductRequestValidator` in `backend/src/Store.Application/Products/Validators/` (name 2–200 trimmed, optional slug `SlugRules.IsValid` and not reserved, description ≤ 2000, price > 0 and ≤ 1,000,000 with ≤ 2 decimals, categoryId > 0); `AdminProductDetailsResponse`, `AdminVariantResponse` (with `Version` = data-model.md ProductVariant.RowVersion as base64), `AdminImageResponse` in `backend/src/Store.Application/Products/Responses/`; `backend/src/Store.Application/Products/Services/AdminProductService.cs` with `GetAsync` (projection; variants by color name then size display order; images by color, display order, id), `CreateAsync` (category must exist and have a parent → 400 `categoryId`; slug given or `SlugRules.FromName`, empty → 400 `name`; 409 `slugAlreadyExists`, re-checked after `DbUpdateException`) and `SetStatusAsync` (activate needs ≥ 1 variant and ≥ 1 image else 409 `productNotReady` with `{ hasVariants, hasImages }`); `backend/src/Store.API/Controllers/Admin/AdminProductsController.cs` (`POST` → 201 + `Location`, `GET {id}`, `PATCH {id}/status`); logs ids only
- [X] T014 [US1] Write `backend/tests/Store.API.Tests/AdminProductTests.cs` (own database): AC 3 (201 `test-hoodie` inactive; same name → 409 `slugAlreadyExists`; slug `filters` → 400; category `men` → 400; unknown category → 400); invalid slug form, name "!!!", price 0 / 1,000,000.01 / 1.234, description 2001 → 400 field errors; details 404 `productNotFound`; activate with no variants → 409 `productNotReady` (AC 4 first step); deactivate always 200; new product absent from the public list
- [X] T015 [US1] Variant create (spec FR-013, FR-014; research R7): `MaxStock = 10_000` in `backend/src/Store.Domain/StoreLimits.cs` and the range check in the constructor of `backend/src/Store.Domain/Entities/ProductVariant.cs` (data-model.md ProductVariant.Stock); `CreateVariantRequest` + validator (stock 0–`MaxStock`); `backend/src/Store.Application/Products/Services/AdminVariantService.cs` `CreateAsync` (404 `productNotFound`; unknown color/size → 400 `colorId`/`sizeId`; duplicate → 409 `variantAlreadyExists`, re-checked after `DbUpdateException`; SKU `P{id:D3}-{COLOR}-{SIZE}`, uppercase, non-alphanumerics removed); `backend/src/Store.API/Controllers/Admin/AdminVariantsController.cs` with `POST /api/admin/products/{id}/variants` → 201
- [X] T016 [US1] Tests for T015: constructor range cases in `backend/tests/Store.Domain.Tests/Entities/ProductVariantTests.cs` (0 and 10,000 accepted; −1 and 10,001 rejected); `backend/tests/Store.API.Tests/AdminVariantTests.cs` (own database): Black/M stock 10 on Test Hoodie → 201 with SKU `P019-BLACK-M` (`P` + the real id padded to 3); size `42` → `P019-WHITE-42` style; again → 409 `variantAlreadyExists` (AC 5); unknown color/size → 400; stock −1/10,001 → 400; unknown product → 404
- [X] T017 [US1] Upload storage and serving (research R9): `backend/src/Store.Application/Common/Storage/IFileStorage.cs`; `backend/src/Store.Infrastructure/Storage/UploadsOptions.cs` (section `Uploads`, `Path`) and `backend/src/Store.Infrastructure/Storage/LocalFileStorage.cs` (`{Guid:N}{extension}`, `FileMode.CreateNew`; `DeleteAsync` accepts only a plain file name, no-op if missing); registration in `backend/src/Store.Infrastructure/DependencyInjection.cs`; `PostConfigure` default `<ContentRoot>/Uploads` and folder creation in `backend/src/Store.API/Program.cs`; `backend/src/Store.API/Extensions/UploadedImagesExtensions.cs` (`UseUploadedImages()` at `/images/uploads`: `PhysicalFileProvider`, content types limited to `.jpg`/`.png`/`.webp`, `ServeUnknownFileTypes = false`, `X-Content-Type-Options: nosniff`); `Uploads/` in `backend/.gitignore`
- [X] T018 [US1] Tests for T017: `backend/tests/Store.Infrastructure.Tests/Storage/LocalFileStorageTests.cs` (save returns a GUID name with the given extension and writes the bytes; delete removes it; delete of a missing file is a no-op; `..\x.png` and `sub/x.png` rejected); `backend/tests/Store.API.Tests/Fixtures/StoreApiFactory.cs` sets `Uploads:Path` to a unique temp folder deleted on dispose; an API test that a file placed there is served with its content type and `nosniff`, and a `.txt` file there is 404
- [X] T019 [P] [US1] Create `backend/src/Store.Application/Products/Services/ImageSignatures.cs` (`Detect(ReadOnlySpan<byte>)` → `.jpg` / `.png` / `.webp` or null), `ImageLimits.cs` (`MaxBytes` = 5,242,880, `RequestLimitBytes` = `MaxBytes` + 65,536) and `ProductImageUrls.cs` (`UploadsPrefix = "/images/uploads/"`, `IsUploaded(url)`, `FileName(url)`) per research R9; `UploadedImagesExtensions` uses the prefix constant
- [X] T020 [P] [US1] Write `backend/tests/Store.Infrastructure.Tests/Catalog/ImageSignaturesTests.cs` (JPEG, PNG, WebP detected; `RIFF....WAVE`, text, GIF, < 12 bytes, empty → null) and `backend/tests/Store.API.Tests/Fixtures/TestImages.cs` (PNG/JPEG/WebP signature + padding to a requested size; text bytes)
- [X] T021 [US1] Image upload (spec FR-017–FR-022; research R9): `MarkMain()`/`ClearMain()` in `backend/src/Store.Domain/Entities/ProductImage.cs` (data-model.md ProductImage.IsMain); `MaxImageDisplayOrder = 1_000` in `backend/src/Store.Domain/StoreLimits.cs`; `UploadImageRequest(Stream Content, long Length, int? ColorId, bool IsMain)` in `backend/src/Store.Application/Products/Requests/`; `backend/src/Store.Application/Products/Services/AdminImageService.cs` `UploadAsync` (404 product; empty/over `MaxBytes`/unknown signature → 400 `invalidImage`; color not used by the product's variants → 400 `colorId`; write file, then one save that sets main when the group is empty or `isMain` is true (clearing the old main) and display order = max in group + 1, capped at `StoreLimits.MaxImageDisplayOrder` (data-model.md ProductImage.DisplayOrder; the cap narrows "last" when the group already reaches 1,000); delete the written file if the save throws); `backend/src/Store.API/Filters/ImageUploadLimitFilter.cs` (resource filter reading the form; limit failures → 400 `invalidImage`); `backend/src/Store.API/Controllers/Admin/AdminImagesController.cs` `POST /api/admin/products/{id}/images` with `[RequestSizeLimit]`, `[RequestFormLimits]` from `ImageLimits.RequestLimitBytes` and the filter, mapping `IFormFile` to the request → 201
- [X] T022 [US1] Write `backend/tests/Store.API.Tests/AdminImageUploadTests.cs` (own database + temp uploads) covering US4-3/4: 100 KB PNG → 201, URL under `/images/uploads/`, GUID name, `GET` of the URL returns the bytes (AC 8); text renamed `.jpg` and a 6 MB image → 400 `invalidImage`, no file written (AC 8); exactly 5,242,880 bytes → 201; 5,242,881 bytes and empty → 400 `invalidImage`; color not used → 400; first image of a group is main even with `isMain` false; a second with `isMain` true becomes main and clears the first; display order goes last; a group whose last image has display order 1,000 gives the new image 1,000 (cap); general (no color) image allowed; unknown product → 404; plus `backend/tests/Store.Infrastructure.Tests/Catalog/ImageUploadCleanupTests.cs` (spec FR-025): `AdminImageService` with `LocalFileStorage` on a temp folder and a `SaveChangesInterceptor` that throws → the exception propagates, no image record exists and the temp folder holds no file
- [X] T023 [US1] Write `backend/tests/Store.API.Tests/AdminProductActivationTests.cs` (own database): AC 4 end to end — create Test Hoodie, activate → 409, add Black/M (stock 10), upload one image, activate → 200; `GET /api/products` includes it and `GET /api/products/test-hoodie` → 200 with the image; deactivate → public details 404 again

**Checkpoint**: US1 complete — a new product can be made sellable through the API

---

## Phase 4: User Story 2 - Admin moves orders through their statuses (Priority: P1)

**Goal**: list and open all orders; move them through the allowed statuses; cancel returns stock.

**Independent Test**: on the seeded orders: filter Pending, move ORD-0007 to Delivered, refuse
ORD-0008 → Delivered, cancel ORD-0006 and check stock.

### Implementation for User Story 2

- [X] T024 [US2] Add to `backend/src/Store.Domain/Entities/Order.cs`: one private transition table, `Confirm(now)`, `Ship(now)`, `Deliver(now)`, `AllowedNextStatuses()` and `static NextStatusesFrom(status)` per data-model.md "Order status transitions" (data-model.md Order.Status, Order.UpdatedAt); `Cancel` reads the same table with unchanged behavior
- [X] T025 [US2] Extend `backend/tests/Store.Domain.Tests/Entities/OrderTests.cs`: every allowed transition sets the status and `UpdatedAt`; every other pair (including same status) throws `DomainException` with status and `UpdatedAt` unchanged; `AllowedNextStatuses` and `NextStatusesFrom` match the table for all five statuses; existing `Cancel` tests untouched
- [X] T026 [US2] Admin order list and details (spec FR-030, FR-031; research R11): `AdminOrderListQuery` (status, search, from, to as strings/`DateTime?`, page, pageSize 20) + validator (`IsEnumName` case-insensitive, page ≥ 1, size 1–100, `from < to`) in `backend/src/Store.Application/Orders/`; `AdminOrderSummaryResponse`, `AdminOrderDetailsResponse` (customer id, name, email, phone; `AllowedNextStatuses` as names); `backend/src/Store.Application/Orders/Services/AdminOrderService.cs` `ListAsync` (`UtcDates.Normalize`; lowercased `Contains` on order number or customer email; `CreatedAt` desc, `Id` desc) and `GetAsync` (projection, then `Order.NextStatusesFrom`); `backend/src/Store.API/Controllers/Admin/AdminOrdersController.cs` (`GET`, `GET {id}`)
- [X] T027 [US2] Write `backend/tests/Store.API.Tests/AdminOrderTests.cs`: all 8 seeded orders, newest first (AC 10); `status=Pending` → ORD-0007, ORD-0008; `status=pending` works; `status=1` and `status=Unknown` → 400; search by `ord-0003` and by part of the customer email; date range inclusive/exclusive edges with `Z` values; `from ≥ to` → 400; page size 101 → 400; page beyond the last → empty with totals; details of ORD-0008 with customer name/email/phone, items, totals and `allowedNextStatuses` [Confirmed, Cancelled]; unknown id → 404 `orderNotFound`
- [X] T028 [US2] Status change (spec FR-032–FR-035; research R11): `ChangeOrderStatusRequest` (status as string) + validator (`IsEnumName`); `AdminOrderService.ChangeStatusAsync` inside `ConcurrencyRetry.RunAsync` (load tracked, items and variants only for Cancelled; not in `AllowedNextStatuses()` → 409 `invalidStatusTransition` with `{ status, allowedNextStatuses }`; call the domain method; restock on cancel; exhausted → 409 `orderConflict`); `PATCH /api/admin/orders/{id}/status` in `AdminOrdersController`; logs order id, number, old → new status, attempt count
- [X] T029 [US2] Write `backend/tests/Store.API.Tests/AdminOrderStatusTests.cs` (own database): ORD-0007 Pending → Confirmed → Shipped → Delivered, each 200 with a later `updatedAt` (`MutableTimeProvider`) (AC 10); ORD-0008 → Delivered 409 `invalidStatusTransition`, unchanged; ORD-0006 (Confirmed) → Cancelled returns each item's quantity to stock (AC 10); ORD-0001 (Delivered) → Cancelled 409, no stock change; same status and `Pending` targets → 409; target `"Unknown"` and `1` → 400 `validationFailed` (field `status`); unknown order → 404; the customer endpoint still refuses to cancel a Confirmed order (FR-035)
- [X] T030 [US2] Concurrency tests: `backend/tests/Store.API.Tests/AdminOrderConcurrencyTests.cs` (own database per run): demo customer cancels ORD-0008 while the admin confirms it, fired together behind a barrier, repeated ≥ 5 times on fresh databases — exactly one 200 and one 409 (`orderCannotBeCancelled` or `invalidStatusTransition`); final status Cancelled with Black/L stock +2 exactly once, or Confirmed with stock unchanged (AC 11); `backend/tests/Store.Infrastructure.Tests/Orders/AdminStatusRaceTests.cs`: an admin attempt whose order row changes after its read (forced like 003 `CancelOrderRaceTests`) re-reads and returns `invalidStatusTransition`; 3 forced conflicts → `orderConflict`; and (spec SC-006) a confirm and a cancel of ORD-0008 run with the `ListLogger` fixture: no captured (formatted) message contains the demo customer's name, email, phone, shipping address or notes, while the order id and number are logged

**Checkpoint**: US2 complete — orders can be fulfilled or cancelled by the admin

---

## Phase 5: User Story 3 - Admin keeps stock right without overwriting sales (Priority: P1)

**Goal**: set stock with the version token; stale tokens are refused; unused variants can be deleted.

**Independent Test**: load a variant, check out 2 of it as a customer, save 15 with the old token
(409, stock 8), then with the new token (200).

### Implementation for User Story 3

- [X] T031 [US3] Admin stock update (spec FR-015; research R6, critical): `SetStock(value)` in `backend/src/Store.Domain/Entities/ProductVariant.cs` (data-model.md ProductVariant.Stock); `UpdateVariantStockRequest(int Stock, byte[]? Version)` + validator (stock 0–`MaxStock`, version present and 8 bytes); `AdminVariantService.SetStockAsync` per research R6 steps 1–6 (tracked load; token compare fast path; client token as `OriginalValue` of data-model.md ProductVariant.RowVersion; `DbUpdateConcurrencyException` → re-read `AsNoTracking` → 409 `stockChanged` with `{ variantId, stock, version }`; no retry; vanished → 404 `variantNotFound`); `PUT /api/admin/variants/{id}` in `AdminVariantsController`; logs variant id and old → new stock
- [X] T032 [US3] Tests for T031: `SetStock` cases in `backend/tests/Store.Domain.Tests/Entities/ProductVariantTests.cs`; `backend/tests/Store.API.Tests/AdminVariantStockTests.cs` (own database): AC 6 (load a variant with stock 10 → customer checks out 2 → save 15 with the old version → 409 `stockChanged`, `details.stock` 8, stock still 8; save 15 with `details.version` → 200, stock 15, new version); stale token with value equal to the current stock → 409; missing/short/non-base64 version → 400; stock 10,001 → 400; unknown id → 404; `backend/tests/Store.Infrastructure.Tests/Catalog/StockUpdateRaceTests.cs`: a checkout-style stock change committed between the admin's read and save (interceptor) → `stockChanged`, never a lost update
- [X] T033 [US3] Variant delete (spec FR-016; research R8): `AdminVariantService.DeleteAsync` (tracked load with product; `OrderItems.Any` → 409 `variantInUse`; remove; deactivate an active product with no other variant, data-model.md Product.IsActive; one save; `DbUpdateException` → re-check → 409 `variantInUse` else rethrow); `DELETE /api/admin/variants/{id}` → 204 in `AdminVariantsController`
- [X] T034 [US3] Tests for T033: `backend/tests/Store.API.Tests/AdminVariantDeleteTests.cs` (own database): seeded variant from ORD-0001 → 409 `variantInUse` (AC 7); Test Hoodie set up as in T023 (Black/M variant, one image, activated) and its variant added to a customer's cart → delete that only variant → 204, the cart no longer has it, the product is inactive (AC 7); deleting one of two variants keeps the product active; deleting the last variant of an inactive product leaves it inactive; unknown id → 404; `backend/tests/Store.Infrastructure.Tests/Catalog/VariantDeleteRaceTests.cs`: a `SaveChangesInterceptor` inserts an order with that variant through a second context just before the delete → `variantInUse`, variant still present

**Checkpoint**: US3 complete — stock edits never overwrite sales

---

## Phase 6: User Story 4 - Admin manages product details and images (Priority: P2)

**Goal**: browse all products, edit details and prices, manage images.

**Independent Test**: list 18 products, deactivate one (admin 18, public 17), change a price,
change and delete images and check files on disk.

### Implementation for User Story 4

- [X] T035 [US4] Admin product list (spec FR-004, FR-005; research R4): `AdminProductListQuery` (search, categoryId, active, featured, lowStock, sort string default `newest`, page, pageSize 20) and `AdminProductSort` (`Newest`, `NameAsc`, `NameDesc`, `PriceAsc`, `PriceDesc`) in `backend/src/Store.Application/Products/Requests/`; validator (`IsEnumName`, page ≥ 1, size 1–100); `AdminProductListItemResponse`; `AdminProductService.ListAsync` (search on name, slug or any variant SKU; low stock = any variant with stock 1–`ShopOptions.LowStockThreshold`, data-model.md ShopOptions.LowStockThreshold; main image by the public rule; each sort ending with `Id`); `GET /api/admin/products` in `AdminProductsController`
- [X] T036 [US4] Write `backend/tests/Store.API.Tests/AdminProductListTests.cs` (own database): 18 products (AC 2); deactivate one → admin 18, public `totalCount` 17 (AC 2); search `MTS-001` finds product 001, search by slug and by name; filters categoryId, active false, featured true; `lowStock=true` returns the 4 products of the seeded low-stock variants and excludes a product whose only low variant has stock 0; item fields (variant count 12, total stock, main image URL, `hasLowStock`) for Classic Cotton T-Shirt; each sort order; `sort=2`/unknown → 400; page size 101 → 400
- [X] T037 [US4] Product update (spec FR-010; research R5): `AdminProductService.UpdateAsync` (404; same validator and category rules; null slug keeps the current slug; slug uniqueness ignores the product itself; `Product.UpdateDetails`); `PUT /api/admin/products/{id}` in `AdminProductsController`
- [X] T038 [US4] Write `backend/tests/Store.API.Tests/AdminProductUpdateTests.cs` (own database): rename without slug keeps the slug; new slug taken by another product → 409; own slug → 200; top-level category → 400; unknown id → 404; `isActive` unchanged; price change → a customer's cart shows the new price while ORD-0001 keeps its item price (US4-6)
- [X] T039 [US4] Image update and delete (spec FR-023–FR-025; research R9): `SetDisplayOrder(value)` in `backend/src/Store.Domain/Entities/ProductImage.cs` using `StoreLimits.MaxImageDisplayOrder` from T021 (data-model.md ProductImage.DisplayOrder); `UpdateImageRequest(bool? IsMain, int? DisplayOrder)` + validator (at least one; display order 1–1,000); `AdminImageService.UpdateAsync` (404 `imageNotFound`; `isMain` true moves the main flag in the group; false on the group's main → 400 `isMain`) and `DeleteAsync` (promote next main by display order then id; deactivate an active product with no image left, data-model.md Product.IsActive; one save; after commit delete the file only when `ProductImageUrls.IsUploaded`, failures logged with ids and exception type); `PATCH`/`DELETE /api/admin/images/{id}` in `AdminImagesController`
- [X] T040 [US4] Tests for T039: `backend/tests/Store.Domain.Tests/Entities/ProductImageTests.cs` (`MarkMain`/`ClearMain`; display order 1 and 1,000 accepted, 0 and 1,001 rejected); `backend/tests/Store.API.Tests/AdminImageManageTests.cs` (own database + temp uploads): delete a seeded image → 204 and its file in the seed folder still exists (AC 8); delete an uploaded image → file removed; deleting the main promotes the next image of its color; deleting the only main of a color promotes none; deleting a product's last image deactivates an active product; `isMain` true moves the flag; `isMain` false on the main → 400; display order change; empty body and 1,001 → 400; unknown id → 404

**Checkpoint**: US4 complete — catalog maintenance works end to end

---

## Phase 7: User Story 5 - Admin organizes categories (Priority: P2)

**Goal**: add, rename and remove categories with one level of nesting.

**Independent Test**: create Hoodies under Men (`men-hoodies`), refuse a child of `men-t-shirts`,
refuse deleting Men, delete Hoodies.

### Implementation for User Story 5

- [X] T041 [US5] Add `static Create(name, slug, Category? parent)` and `Rename(name)` to `backend/src/Store.Domain/Entities/Category.cs` per data-model.md "Changed: Category" (data-model.md Category.ParentCategoryId: parent must be top level; Category.Name, Category.Slug not blank); the constructor stays for the seeder
- [X] T042 [US5] Write `backend/tests/Store.Domain.Tests/Entities/CategoryTests.cs`: top level and child creation; a parent that has a parent throws; blank name/slug throw; `Rename` changes only the name
- [X] T043 [US5] Admin categories (spec FR-026–FR-029; research R10): `CreateCategoryRequest`, `RenameCategoryRequest` + validators (name 2–100) in `backend/src/Store.Application/Categories/Requests/` and `Validators/`; `AdminCategoryResponse`; `backend/src/Store.Application/Categories/Services/AdminCategoryService.cs` (parent unknown or not top level → 400 `parentId`; slug via `SlugRules.FromName` / `SlugRules.ForChildCategory`, empty → 400 `name`; 409 `slugAlreadyExists` re-checked after `DbUpdateException`; rename keeps slug and parent; delete → 409 `categoryInUse` when it has products or children, re-checked after `DbUpdateException`); `backend/src/Store.API/Controllers/Admin/AdminCategoriesController.cs` (`POST` → 201, `PUT {id}`, `DELETE {id}` → 204)
- [X] T044 [US5] Write `backend/tests/Store.API.Tests/AdminCategoryTests.cs` (own database): "Hoodies" under Men → 201 `men-hoodies` (AC 9); top level "Accessories" → `accessories`; under `men-t-shirts` → 400 (AC 9); unknown parent → 400; same name again → 409 `slugAlreadyExists`; rename keeps `men-hoodies`; delete Men → 409 `categoryInUse` (AC 9); delete a child with products → 409; delete empty Hoodies → 204 (AC 9); unknown id → 404 `categoryNotFound`; the public categories endpoint shows the new category

**Checkpoint**: US5 complete

---

## Phase 8: User Story 6 - Admin sees the dashboard (Priority: P2)

**Goal**: revenue, counts per status, best sellers and low stock for a date range.

**Independent Test**: dashboard on the seeded store with the default range and invalid ranges.

### Implementation for User Story 6

- [X] T045 [US6] Dashboard (spec FR-036–FR-038; research R12): `backend/src/Store.Application/Dashboard/Requests/DashboardQuery.cs` (`From`, `To` as `DateTime?`); `backend/src/Store.Application/Dashboard/Validators/DashboardRangeValidator.cs` (FluentValidation, constitution API Conventions: validates the resolved UTC range — `from < to` and `to − from` ≤ 366 days — with field errors on `from`/`to`); `backend/src/Store.Application/Dashboard/Responses/DashboardResponse.cs` (from, to and the procedure fields per contracts/api.md); `backend/src/Store.Application/Dashboard/Services/IDashboardStatsQuery.cs` and `AdminDashboardService.cs` (`UtcDates.Normalize`; defaults from `TimeProvider`: `to` = now, `from` = `to` − 30 days; then calls the validator; threshold from data-model.md ShopOptions.LowStockThreshold); `backend/src/Store.Infrastructure/Dashboard/DashboardStatsQuery.cs` (interpolated `SqlQuery<string>` `EXEC dbo.sp_GetDashboardStats ...`, single row, `JsonSerializer` web defaults); registrations; `backend/src/Store.API/Controllers/Admin/AdminDashboardController.cs` (`GET /api/admin/dashboard`)
- [X] T046 [US6] Write `backend/tests/Store.API.Tests/AdminDashboardTests.cs`: after advancing the test clock by 1 minute (ORD-0008 is seeded at exactly the seed time), the default range → revenue 5200, 8 orders, statuses 2/1/1/3/1, the 5 best sellers and the 4 low-stock variants of the 001 contract (AC 12); at exactly the seed time (clock not advanced) the default range → 7 orders, documenting that `to` is exclusive; response `from`/`to` = now − 30 days / now; only `from` given → `to` = now; a range with no orders → zeros and empty best sellers; 367 days → 400; exactly 366 days → 200; `from` after `to` and `from` = `to` → 400 (AC 12); `Shop:LowStockThreshold = 1` (factory setting) → only the stock-1 variants

**Checkpoint**: US6 complete

---

## Phase 9: User Story 7 - Only admins reach the admin area (Priority: P3)

**Goal**: every admin endpoint refuses anonymous callers and customers.

**Independent Test**: call every admin endpoint without a token and with the demo customer's token.

### Tests for User Story 7

- [X] T047 [US7] Write `backend/tests/Store.API.Tests/AdminAccessTests.cs`: a theory over all 19 admin endpoints (method + route from contracts/api.md) → 401 `unauthorized` without a token and 403 `forbidden` with the demo customer's token (AC 1); the theory's endpoint list matches the admin actions found by reflection (no endpoint left out); `/images/uploads/<file>` stays public. The policy guard itself is T004

**Checkpoint**: all stories complete

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T048 Run `dotnet test backend --settings backend/coverage.runsettings --collect:"XPlat Code Coverage"`; all tests pass including 001–003 (AC 13, FR-043); merge the per-project reports (scratch script) and confirm ≥ 80% line and branch coverage on every changed non-excluded file; add tests where short; report the numbers
- [X] T049 Run the [quickstart.md](quickstart.md) validation steps 1–6 against the local SQL Server and `Uploads` folder; record which local data changed; measure admin calls (< 1 s) and a 5 MiB upload (< 2 s) (SC-007)
- [X] T050 Security/Data Access review of the 004 changes (constitution Quality Gates): only the dashboard `SqlQuery` is raw SQL and it is interpolated; enum options validated by name; every admin controller `AdminOnly`; read-only queries `AsNoTracking` + `Select`, tracked loads only for writes; no `DateTime.Now`/`UtcNow`; uploads: content-checked, generated names, path traversal impossible, seed files never deleted, only image types served with `nosniff`; logs carry no customer name, email, phone, address, notes or uploaded file names; no product delete endpoint; no debug or commented-out code

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** → **Foundational (Phase 2)** → user stories → **Polish (Phase 10)**
- **US1 (Phase 3)** depends on Foundational
- **US2 (Phase 4)** depends on Foundational only (seeded orders); independent of US1
- **US3 (Phase 5)** depends on US1 (`AdminVariantService`, `AdminVariantsController`, Test Hoodie
  set-up for AC 7)
- **US4 (Phase 6)** depends on US1 (`AdminProductService`, `AdminImageService`, upload)
- **US5 (Phase 7)** depends on Foundational only (`SlugRules`)
- **US6 (Phase 8)** depends on Setup (threshold) and Foundational (`UtcDates`)
- **US7 (Phase 9)** depends on US1–US6 (all endpoints exist)

### Within Each Story

- Implementation first, then its tests; every commit builds
- Domain before services (T009 before T013, T024 before T026, T041 before T043)
- Storage and signatures (T017–T020) before upload (T021)

### Parallel Opportunities

- T004 right after T003 (needs `Policies.AdminOnly`); it guards every later admin controller commit
- T005/T006 and T007/T008 alongside T003/T004
- T019/T020 alongside T017/T018
- After Foundational: US2, US5 and US6 can be worked in parallel with US1 (different files;
  only `DependencyInjection.cs` is shared — merge carefully)
- US3 and US4 in parallel after US1 (shared files: `AdminVariantsController` vs.
  `AdminProductsController`/`AdminImagesController` are distinct)

---

## Parallel Example: after Foundational

```text
Task: "US2 — Order transitions (T024–T030)"
Task: "US5 — Categories (T041–T044)"
Task: "US6 — Dashboard (T045–T046)"
```

## Parallel Example: User Story 1 helpers

```text
Task: "T019 ImageSignatures, ImageLimits, ProductImageUrls"
Task: "T020 ImageSignaturesTests, TestImages"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 + Phase 2
2. Phase 3 (US1): a product can be created and made sellable
3. Validate with the US1 tests

### Incremental Delivery

1. US1 → products, variants, upload, activation
2. US2 → order fulfilment and admin cancel
3. US3 → safe stock edits, variant delete
4. US4 → product list/edit, image management
5. US5 → categories
6. US6 → dashboard
7. US7 → access guard tests
8. Polish → coverage, quickstart, security review

---

## Notes

- No migration in this feature; nothing to apply to the hosted database.
- API test classes that change products, stock, categories or seeded orders, or send parallel
  requests, use their own database; upload tests also use their own temp `Uploads:Path`.
- Test Hoodie gets id 19 only on a fresh seeded database; tests read the real id from the create
  response and build the expected SKU from it.
