# Implementation Plan: Backend Admin — Catalog, Orders & Dashboard

**Branch**: `feat/004-backend-admin` | **Date**: 2026-11-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-backend-admin/spec.md`

**Tracking**: GitHub issue #8. Commits `<type> #F004-T0xx <summary>`, one task per commit; commits
outside the task list use `#F004`. The PR into `develop` includes `Closes #8`.

## Summary

Add the admin API under `/api/admin` (role Admin): lookups; products (list, details, create,
update, activate/deactivate); variants (create with generated SKU, stock update guarded by the
variant's rowversion, delete); images (content-checked upload to a local uploads folder, main
flag, display order, delete); categories (one level, generated slugs); orders (list, details,
status changes owned by the `Order` entity with the 003 retry); and the dashboard via the 001
procedure. No schema change. Rules move into the domain (`Product.Create/Activate/Deactivate`,
`ProductVariant.SetStock`, `ProductImage.MarkMain`, `Category.Create`, `Order.Confirm/Ship/Deliver`).

## Technical Context

**Language/Version**: C# 14 on .NET 10 (as 001–003)

**Primary Dependencies**: no new packages (EF Core 10.0.15, FluentValidation 12.2.0, JwtBearer
10.0.15, Swashbuckle 11.0.1)

**Storage**: SQL Server (no migration); uploaded image files in a local folder (`Uploads:Path`,
default `<ContentRoot>/Uploads`, git-ignored), served at `/images/uploads`

**Testing**: xUnit, Shouldly, coverlet; `Store.API.Tests` (WebApplicationFactory, one seeded
database per class, temp uploads folder), `Store.Domain.Tests`, `Store.Infrastructure.Tests`

**Target Platform**: ASP.NET Core Web API on Windows/IIS (MonsterASP.NET)

**Project Type**: web service (backend only)

**Performance Goals**: admin calls under 1 s locally; 5 MiB upload under 2 s (SC-007)

**Constraints**: a sale is never overwritten by an admin stock edit (rowversion); upload content
checked by signature, ≤ 5 MiB, generated names only; seed image files never deleted; no raw SQL
except the interpolated `SqlQuery` for the procedure; no PII in logs

**Scale/Scope**: 19 endpoints (1 lookups, 5 products, 3 variants, 3 images, 3 categories, 3
orders, 1 dashboard, + static `/images/uploads`); 5 domain entities changed; 0 migrations

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Status | How |
|---|---|---|
| I. Rules in Domain/Application, not controllers | ✅ | entity methods ([R1](research.md#r1-domain-rules)); readiness, slug, image-group rules in `Admin*` services; controllers only map HTTP |
| I. `Order` owns transitions, rejects invalid ones | ✅ | `Confirm/Ship/Deliver/Cancel` + transition table + `DomainException` |
| I. DB constraints only a safety net | ✅ | slug/variant uniqueness, restrict FKs checked in code first; DB errors re-checked ([R3](research.md#r3-slugs), [R8](research.md#r8-variant-delete-vs-checkout)) |
| I. No MediatR/CQRS/events; Requests/Responses/Validators/Services (1.7.4) | ✅ | `Products/`, `Orders/`, `Categories/` extended; new `Dashboard/`, `Lookups/` in that layout |
| II. `IAppDbContext`, no repository | ✅ | services use `IAppDbContext`; `IFileStorage` is file I/O, not data access |
| II. Read-only queries `AsNoTracking` + `Select` | ✅ | all lists, details, lookups; tracked loads only for writes |
| II. Named migrations; exactly one stored procedure | ✅ | no migration; reuses `sp_GetDashboardStats` |
| III. Raw SQL only via interpolated `SqlQuery`/`FromSql` | ✅ | `DashboardStatsQuery` ([R12](research.md#r12-dashboard)) |
| III. Sort/filter options from enums | ✅ | `AdminProductSort`, `OrderStatus` validated by name ([R4](research.md#r4-admin-product-list-and-details)) |
| III. Role-based authorization on every admin endpoint | ✅ | `AdminOnly` policy + guard test ([R2](research.md#r2-admin-only-authorization)) |
| III. No secrets committed | ✅ | new settings are not secrets (`Shop:LowStockThreshold`, `Uploads:Path`) |
| IV. Stock per variant; rowversion; never oversell | ✅ | admin stock update uses the rowversion as original value, no silent overwrite ([R6](research.md#r6-admin-stock-update-critical-area)) |
| V. Deactivate, never delete products; order snapshots | ✅ | no product delete endpoint; price changes never touch `OrderItems` |
| Business: statuses, cancel returns stock, low-stock threshold from configuration, dashboard rules | ✅ | [R11](research.md#r11-admin-orders), [R12](research.md#r12-dashboard) |
| API: `/api/admin`, one error shape, codes as constants, FluentValidation | ✅ | 9 new codes ([R14](research.md#r14-error-codes-and-details)) |
| AI-Assisted: explain variants/stock, concurrency, transitions + tests | ✅ | R6, R8, R11 explanations; tests in [R16](research.md#r16-tests) |
| Quality Gates: order transition tests; dashboard against seed | ✅ | `OrderTests`, `AdminOrderStatusTests`, `AdminDashboardTests` |
| Workflow: approved deps, 80% coverage, backend only, `#F004` work items | ✅ | no new packages |

**Result**: PASS (constitution 1.7.5). Re-checked after Phase 1: no change.

## Project Structure

### Documentation (this feature)

```text
specs/004-backend-admin/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.md
├── checklists/requirements.md
└── tasks.md              # created by /speckit-tasks
```

### Source Code (new ✚ / changed ✎)

```text
backend/
├── .gitignore                               ✎ Uploads/
├── src/
│   ├── Store.Domain/
│   │   ├── StoreLimits.cs                   ✎ MaxStock, MaxImageDisplayOrder
│   │   └── Entities/                        ✎ Product (Create, UpdateDetails, Activate, Deactivate),
│   │                                          ProductVariant (SetStock), ProductImage (MarkMain,
│   │                                          ClearMain, SetDisplayOrder), Category (Create, Rename),
│   │                                          Order (Confirm, Ship, Deliver, AllowedNextStatuses)
│   ├── Store.Application/
│   │   ├── Common/
│   │   │   ├── ShopOptions.cs               ✎ LowStockThreshold + validation
│   │   │   ├── UtcDates.cs                  ✚
│   │   │   ├── Slugs/SlugRules.cs           ✚
│   │   │   ├── Storage/IFileStorage.cs      ✚
│   │   │   └── Errors/ErrorCodes.cs         ✎ 9 codes
│   │   ├── Lookups/                         ✚ Responses/ (LookupsResponse …), Services/AdminLookupService
│   │   ├── Products/
│   │   │   ├── Requests/                    ✚ AdminProductListQuery, AdminProductSort, SaveProductRequest,
│   │   │   │                                  SetProductStatusRequest, CreateVariantRequest,
│   │   │   │                                  UpdateVariantStockRequest, UploadImageRequest, UpdateImageRequest
│   │   │   ├── Responses/                   ✚ AdminProductListItemResponse, AdminProductDetailsResponse,
│   │   │   │                                  AdminVariantResponse, AdminImageResponse, StockChangedDetails
│   │   │   ├── Validators/                  ✚ one validator per request
│   │   │   └── Services/                    ✚ AdminProductService, AdminVariantService, AdminImageService,
│   │   │                                      ImageSignatures, ImageLimits, ProductImageUrls
│   │   ├── Categories/
│   │   │   ├── Requests/                    ✚ CreateCategoryRequest, RenameCategoryRequest
│   │   │   ├── Responses/                   ✚ AdminCategoryResponse
│   │   │   ├── Validators/                  ✚
│   │   │   └── Services/                    ✚ AdminCategoryService
│   │   ├── Orders/
│   │   │   ├── Requests/                    ✚ AdminOrderListQuery, ChangeOrderStatusRequest
│   │   │   ├── Responses/                   ✚ AdminOrderSummaryResponse, AdminOrderDetailsResponse
│   │   │   ├── Validators/                  ✚
│   │   │   └── Services/                    ✚ AdminOrderService
│   │   ├── Dashboard/
│   │   │   ├── Requests/                    ✚ DashboardQuery
│   │   │   ├── Responses/                   ✚ DashboardResponse
│   │   │   ├── Validators/                  ✚ DashboardRangeValidator
│   │   │   └── Services/                    ✚ AdminDashboardService, IDashboardStatsQuery
│   │   └── DependencyInjection.cs           ✎ admin services
│   ├── Store.Infrastructure/
│   │   ├── Storage/                         ✚ LocalFileStorage, UploadsOptions
│   │   ├── Dashboard/DashboardStatsQuery.cs ✚
│   │   └── DependencyInjection.cs           ✎ storage, dashboard query, UploadsOptions
│   └── Store.API/
│       ├── Controllers/Admin/               ✚ AdminLookupsController, AdminProductsController,
│       │                                      AdminVariantsController, AdminImagesController,
│       │                                      AdminCategoriesController, AdminOrdersController,
│       │                                      AdminDashboardController
│       ├── Authorization/Policies.cs        ✎ AdminOnly
│       ├── Filters/ImageUploadLimitFilter.cs ✚
│       ├── Extensions/UploadedImagesExtensions.cs ✚ /images/uploads static files
│       ├── Program.cs                       ✎ uploads path, UseUploadedImages
│       └── appsettings.json                 ✎ "Shop": { "LowStockThreshold": 3 }
└── tests/
    ├── Store.Domain.Tests/Entities/         ✚ ProductTests, CategoryTests, ProductImageTests;
    │                                          ✎ ProductVariantTests, OrderTests
    ├── Store.Infrastructure.Tests/          ✚ Catalog/VariantDeleteRaceTests, Catalog/StockUpdateRaceTests,
    │                                          Catalog/ImageUploadCleanupTests, Orders/AdminStatusRaceTests,
    │                                          Storage/LocalFileStorageTests, Common/SlugsTests,
    │                                          Common/UtcDatesTests, Catalog/ImageSignaturesTests;
    │                                          ✎ Shop/ShopOptionsValidatorTests
    └── Store.API.Tests/
        ├── Fixtures/                        ✚ AdminClient, TestImages; ✎ StoreApiFactory (temp Uploads:Path)
        ├── AdminControllerPolicyTests.cs    AdminOnly guard over all admin controllers (foundational, T004)
        ├── AdminAccessTests.cs              US7, AC 1 (401/403 for all 19 endpoints)
        ├── AdminLookupsTests.cs             FR-003
        ├── AdminProductListTests.cs         US4-1/2, AC 2 (own DB: deactivates)
        ├── AdminProductTests.cs             US1, AC 3, 4 (own DB)
        ├── AdminVariantTests.cs             US1-5/6, US3, AC 5, 6, 7 (own DB)
        ├── AdminImageTests.cs               US4-3/4/5, AC 8 (own DB + temp uploads)
        ├── AdminCategoryTests.cs            US5, AC 9 (own DB)
        ├── AdminOrderTests.cs               US2-1/2, AC 10 list/filter
        ├── AdminOrderStatusTests.cs         US2-3–6, AC 10 transitions (own DB)
        ├── AdminOrderConcurrencyTests.cs    US2-7, AC 11 (own DB, parallel, repeated)
        └── AdminDashboardTests.cs           US6, AC 12
```

**Structure Decision**: extend the existing feature folders with `Admin*` services (developer
decision) and add `Lookups/` and `Dashboard/`, all with `Requests/`, `Responses/`, `Validators/`,
`Services/` (constitution 1.7.4). Admin controllers live in `Store.API/Controllers/Admin/`. Variant
and image services are split from `AdminProductService` to keep each class small (Sonar
constructor and complexity limits).

## Key design points

- **Admin stock update** ([R6](research.md#r6-admin-stock-update-critical-area), critical): the
  client's `version` becomes the rowversion's original value; a stale token → 409 `stockChanged`
  with current stock and version; no retry. Checkout/cancel use the same rowversion, so the second
  writer always sees the first.
- **Variant delete** ([R8](research.md#r8-variant-delete-vs-checkout)): check order items first;
  a racing order makes the restrict FK fail the save → re-check → `variantInUse`. Cart lines go by
  cascade; the last variant deactivates an active product in the same save.
- **Order status** ([R11](research.md#r11-admin-orders), critical): `ConcurrencyRetry` from 003,
  re-checking `AllowedNextStatuses()` on every attempt; admin confirm vs. customer cancel → exactly
  one wins, stock returned at most once.
- **Images** ([R9](research.md#r9-images)): signature check, 5 MiB, GUID names, file written
  before the record and removed if the save fails; uploaded files deleted after commit, seed files
  never; `/images/uploads` serves only the three types with `nosniff`.
- **Slugs** ([R3](research.md#r3-slugs)): one helper for products and categories; `filters`
  reserved; uniqueness 409 with a re-check after a unique-index failure.
- **Dashboard** ([R12](research.md#r12-dashboard)): Infrastructure calls the procedure with
  interpolated parameters; defaults and range rules in `AdminDashboardService`; threshold from
  configuration only.
- **Logging** ([R15](research.md#r15-logging)): ids and counts only; admin responses may contain
  customer data, logs never do.

## Acceptance criteria → tests

| AC | Test class |
|---|---|
| 1 | AdminAccessTests |
| 2 | AdminProductListTests |
| 3, 4 | AdminProductTests (+ AdminVariantTests, AdminImageTests for the setup steps) |
| 5 | AdminVariantTests |
| 6 | AdminVariantTests (stock vs. checkout) |
| 7 | AdminVariantTests; VariantDeleteRaceTests |
| 8 | AdminImageTests; ImageSignaturesTests; LocalFileStorageTests |
| 9 | AdminCategoryTests; CategoryTests |
| 10 | AdminOrderTests, AdminOrderStatusTests; OrderTests |
| 11 | AdminOrderConcurrencyTests; AdminStatusRaceTests |
| 12 | AdminDashboardTests |
| 13 | full suite |

## Complexity Tracking

No constitution violations requiring justification.
