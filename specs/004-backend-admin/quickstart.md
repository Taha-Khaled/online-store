# Quickstart: Backend Admin (004-backend-admin)

## Prerequisites

Everything from the [001](../001-database/quickstart.md), [002](../002-backend-core/quickstart.md)
and [003](../003-backend-shopping/quickstart.md) quickstarts (SDK, local SQL Server
`localhost\MSSQLSERVER01`, the six User Secrets).

## Configuration

- `Shop:LowStockThreshold` in `appsettings.json` (default 3, not a secret). A value below 1 stops
  the API at startup with a message naming the key. Production: `Shop__LowStockThreshold`.
- `Uploads:Path`: optional; default `<ContentRoot>/Uploads` (created at startup, ignored by git).
  Production: `Uploads__Path` pointing to a folder the site's app pool can write to, outside the
  deployed files so a redeploy does not delete uploads.

## Database

No migration in this feature.

## Validate

Log in as `admin@store.local` (seeded password) and use its access token for every
`/api/admin` call; bodies in [contracts/api.md](contracts/api.md).

1. **Access (US7)**: any `/api/admin/...` call without a token → 401; with the
   `customer@store.local` token → 403 `forbidden`.
2. **Products (US1, US4)**: `GET /api/admin/products` → `totalCount` 18. Create "Test Hoodie" in
   `men-t-shirts` → 201, slug `test-hoodie`, `isActive` false. Repeat → 409 `slugAlreadyExists`.
   Activate → 409 `productNotReady`. Add Black/M stock 10 → SKU `P019-BLACK-M`. Upload a PNG →
   201; open its `url` in a browser. Activate → 200; `GET /api/products/test-hoodie` → 200.
3. **Stock (US3)**: note a variant's `version`, place a customer order for it, then
   `PUT /api/admin/variants/{id}` with the old version → 409 `stockChanged` with the current stock
   and version; repeat with that version → 200.
4. **Categories (US5)**: create "Hoodies" under Men → `men-hoodies`; delete Men → 409
   `categoryInUse`; delete Hoodies → 204.
5. **Orders (US2)**: `GET /api/admin/orders?status=Pending` → ORD-0007, ORD-0008. Move ORD-0007 to
   Confirmed, Shipped, Delivered. `PATCH` ORD-0008 to Delivered → 409 `invalidStatusTransition`.
6. **Dashboard (US6)**: on a freshly seeded database, `GET /api/admin/dashboard` → revenue 5200,
   8 orders. `?from=2025-01-01T00:00:00Z&to=2026-11-26T00:00:00Z` → 400.
7. **Concurrency (AC 6, 11) and file checks (AC 8)**: covered by the automated tests.
8. **Full suite with coverage**:

   ```powershell
   $env:STORE_TEST_SQLSERVER = "Server=localhost\MSSQLSERVER01;Integrated Security=true;TrustServerCertificate=true"
   dotnet test backend --settings backend/coverage.runsettings --collect:"XPlat Code Coverage"
   ```

## Production notes

- Steps 2–5 change local data; re-seed a fresh database to reset.
- Uploaded files live only on the API site's disk; back up `Uploads:Path` with the database.
