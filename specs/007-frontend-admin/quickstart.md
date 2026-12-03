# Quickstart: Frontend Admin (007-frontend-admin)

Prerequisites, configuration and local run: [005 quickstart](../005-frontend-store/quickstart.md).
End-to-end setup (fresh `OnlineStore_E2E` every run, `sqlcmd`, the three `E2E_*` variables):
[006 quickstart](../006-frontend-shopping/quickstart.md#end-to-end-tests-fresh-database-every-run).
Log in as `admin@store.local` with the seed admin password from your secrets.

## Unit, component and route tests (no backend needed)

```powershell
cd frontend
npm run lint
npm run typecheck
npm run test               # vitest run
npm run test:coverage      # ≥ 80% lines and branches on changed src/**
```

Focused runs: `npm run test -- admin`, `-- slugify`, `-- cairo-dates`, `-- upload`.

## End-to-end tests

```powershell
cd frontend
npm run test:e2e           # 005 + 006 + 007 specs on a freshly dropped OnlineStore_E2E
```

## Validate (acceptance criteria)

| # | Check | Expected |
|---|---|---|
| 1 | log in as the admin | lands on `/admin`; revenue, total orders, 5 status counts, best sellers, low-stock variants equal `GET /api/admin/dashboard` for the same range |
| 2 | a customer opens `/admin/products`; a visitor opens `/admin/orders` | "not allowed" (403); `/login?returnUrl=%2Fadmin%2Forders`, then back |
| 3 | `/admin/products`; search `MTS-001-BLK-M`; filter Low stock | active and inactive shown; one result, Classic Cotton T-Shirt; only rows marked "Low stock" |
| 4 | New product "E2E Tee …" in Men → T-Shirts; Activate; add Black/M stock 10; upload a PNG; Activate | inactive after create; "variants and images are missing"; then active and listed on `/products` |
| 5 | upload a text file named `.jpg`; upload a 5 MB + 1 B file | friendly error each time; image grid unchanged |
| 6 | open a variant's stock; buy that variant as a customer (API); save a new stock | "Stock changed to X…"; Apply N anyway → saved |
| 7 | delete Classic Cotton T-Shirt Black/L; delete an unused variant of your product | "has been ordered, so it can't be deleted"; removed |
| 8 | make another image main, change display order, delete images down to none on an active product | new main shown in the store; order changes; "the product was deactivated" |
| 9 | create "Hoodies" under Men; open the parent list; delete Men; rename Hoodies | slug `men-hoodies`; only Men, Women, Shoes, None; "still has products or subcategories"; slug unchanged |
| 10 | place an order as a new customer; Confirm → Ship → Deliver; place another, Confirm, Cancel | Delivered has no buttons; cancelled order's stock is back on the product's admin page |
| 11 | any admin page | dates like "3 Dec 2026, 14:05" (Cairo), money "EGP 650.00" |
| 12 | `npm run test:e2e` | network guard passes in every admin spec; `document.cookie` holds no token |
| 13 | `npm run test:e2e` | every 005 and 006 spec still passes |
