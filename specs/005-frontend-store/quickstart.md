# Quickstart: Frontend Store (005-frontend-store)

## Prerequisites

- Node.js 24 LTS (`nvm install 24` then `nvm use 24`; `frontend/.nvmrc` says `24`).
- Everything from the backend quickstarts ([001](../001-database/quickstart.md),
  [002](../002-backend-core/quickstart.md)): .NET SDK, local SQL Server `localhost\MSSQLSERVER01`,
  the API's User Secrets.

## Configuration

`frontend/.env.local` (git-ignored; template in `frontend/.env.example`):

```dotenv
API_BASE_URL=http://localhost:5103
IMAGES_BASE_URL=http://localhost:5103
```

Both are server-only ([contracts/session.md](contracts/session.md#configuration-server-only-no-next_public_-variables)).

## Run locally (manual checks)

```powershell
# terminal 1: API (developer database, http profile)
dotnet run --project backend/src/Store.API --launch-profile http

# terminal 2: store
cd frontend
npm ci
npm run dev        # http://localhost:3000
```

## Unit and component tests (no backend needed)

```powershell
cd frontend
npm run lint
npm run test               # vitest run
npm run test:coverage      # ≥ 80% lines and branches; components/ui, config and type-only files excluded
```

## End-to-end tests (throwaway database)

The e2e run never uses the developer's `OnlineStore` database. Playwright starts the API against
`OnlineStore_E2E` (created, migrated and seeded on first start, reused afterwards) and the store as
a production build.

Set the three values once as Windows user environment variables (like `STORE_TEST_SQLSERVER`), so
they survive reboots and temp-folder cleanup. The passwords are local test values of your choice;
they never go into the repository.

```powershell
# once; open a new terminal afterwards
[Environment]::SetEnvironmentVariable("E2E_SQL_CONNECTION", "Server=localhost\MSSQLSERVER01;Database=OnlineStore_E2E;Integrated Security=true;TrustServerCertificate=true", "User")
[Environment]::SetEnvironmentVariable("E2E_ADMIN_PASSWORD", "<seed admin password for the e2e database>", "User")
[Environment]::SetEnvironmentVariable("E2E_CUSTOMER_PASSWORD", "<seed customer password for the e2e database>", "User")

cd frontend
npx playwright install chromium        # once
npm run test:e2e
```

The config passes these to the API as `ConnectionStrings__Store`, `Seed__AdminPassword` and
`Seed__CustomerPassword` (the remaining API secrets come from its User Secrets). Ports: API 5103,
store 3000; both must be free.

The seed passwords are applied only when `OnlineStore_E2E` is first created and seeded. **If the
password values are lost or changed**, drop `OnlineStore_E2E`; the next `npm run test:e2e` creates
and seeds it again with the current values.

Reset the e2e database (only `OnlineStore_E2E`):

```powershell
dotnet ef database drop --force --project backend/src/Store.Infrastructure --startup-project backend/src/Store.API --connection $env:E2E_SQL_CONNECTION
```

## Validate (acceptance criteria)

| # | Check | Expected |
|---|---|---|
| 1 | open `/` | 6 featured products with images and `EGP` prices |
| 2 | `/products`; change sort and a filter; reload | 18 products, 12 on page 1; URL holds the values; same results after reload |
| 3 | search `shoes`, size 42 | 5 products (same as `GET /api/products?search=shoes&size=42`) |
| 4 | category menu → Shoes | Men, Women, Shoes with children; Shoes shows 6 |
| 5 | `/products/classic-cotton-t-shirt` | 3 colors; White switches images, L disabled; Black/M max quantity 1 |
| 6 | `/products/does-not-exist` | 404 page with links back |
| 7 | register a new email; then register it again | logged in, name in header; then error on the email field |
| 8 | log in `customer@store.local`; then a wrong password | "Demo Customer" in header; generic error |
| 9 | log in as admin; customer opens `/admin`; visitor opens `/account` | `/admin`; "not allowed"; login then back to `/account` |
| 10 | `/login?returnUrl=https://evil.com` and log in | home page |
| 11 | delete the `store_at` cookie in dev tools, reload | still logged in, new cookies; `document.cookie` shows no `store_` cookie |
| 12 | `npm run test -- renewal` | the single-renewal tests pass (exactly 1 refresh call) |
| 13 | log out, press Back | cookies gone, API logout called; `/account` sends to login |
| 14 | `npm run test:e2e` | network check passes: no browser request to `http://localhost:5103` |
