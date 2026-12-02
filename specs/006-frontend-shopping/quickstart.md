# Quickstart: Frontend Shopping (006-frontend-shopping)

Prerequisites, configuration and local run are unchanged from
[005 quickstart](../005-frontend-store/quickstart.md) (Node.js 24, API on 5103, store on 3000,
`frontend/.env.local`).

## Unit and component tests (no backend needed)

```powershell
cd frontend
npm run lint
npm run typecheck
npm run test               # vitest run
npm run test:coverage      # ≥ 80% lines and branches on changed src/** (005 exclusions)
```

Focused runs while working: `npm run test -- guest-cart`, `-- cart`, `-- checkout`, `-- orders`,
`-- auth/actions`.

## End-to-end tests (fresh database every run)

Same three user environment variables as 005 (`E2E_SQL_CONNECTION`, `E2E_ADMIN_PASSWORD`,
`E2E_CUSTOMER_PASSWORD`). New in 006:

- `E2E_SQL_CONNECTION` **must** name `Database=OnlineStore_E2E` and use `Integrated
  Security=true`; the reset script refuses anything else.
- `sqlcmd` must be on `PATH` (installed with the ODBC 17 client tools:
  `C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\170\Tools\Binn`).

```powershell
cd frontend
npm run test:e2e
```

Each run: `e2e/reset-database.mts` drops `OnlineStore_E2E` → the API starts and creates, migrates
and seeds it → the store builds and starts → specs run serially (one worker). The 005 manual reset
command is no longer needed.

## Validate (acceptance criteria)

| # | Check | Expected |
|---|---|---|
| 1 | visitor: `/products/basic-ribbed-top`, White, S, quantity 2, Add to cart; open `/cart` | header shows 2; line Basic Ribbed Top White/S ×2; subtotal 600 EGP; "Shipping is added at checkout" |
| 2 | reload; open the store in a second tab; change the quantity in one tab | count 2 in both; the other tab's count follows |
| 3 | visitor: Classic Cotton T-Shirt Black/M, Add to cart twice | quantity stays 1; limit message |
| 4 | with a guest cart, log in as a customer | `/cart` shows the lines from the server; `localStorage.store_guest_cart_v1` gone; same header count |
| 5 | visitor opens `/checkout`; log in | sent to `/login?returnUrl=%2Fcheckout`; land on `/checkout` with the merged cart |
| 6 | new customer: White/S ×2, checkout with valid details | confirmation: ORD number > ORD-0008, total 650, items; `/cart` empty; header 0 |
| 7 | new customer on `/checkout`; the test sets the variant's stock to 0 through the admin API; Place order | stays on checkout; item listed as out of stock with link to cart; no new order in `/account/orders` |
| 8 | `/account/orders` | newest first, Cairo dates; opening one shows its details |
| 9 | cancel a Pending order; demo customer opens ORD-0006 | Cancelled, no button; ORD-0006 (Confirmed) has no button |
| 10 | log in as admin; open `/` and a product page | no cart icon; no add-to-cart |
| 11 | new customer with an empty cart opens `/checkout` | `/cart` with "Your cart is empty." |
| 12 | `npm run test:e2e` | network check passes in every spec; `document.cookie` shows no token |

## Manual checks worth doing once

- Edit `store_guest_cart_v1` by hand (bad JSON, 40 lines, quantity 9): the store and `/cart` keep
  working with a cleaned cart.
- A failed merge (covered by the MSW tests of `loginAction`): login succeeds, no summary, and the
  guest cart is still in `localStorage`.
- Double-click "Place order": one order only.
