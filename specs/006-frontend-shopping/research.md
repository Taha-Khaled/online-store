# Research: Frontend Shopping (006-frontend-shopping)

Sources: the 005 code under `frontend/src` (API client, auth actions, proxy, route rules, product
page), the Next.js 16.4.6 package (`next/cache` exports `revalidatePath`, `refresh`), the 003
contract (`specs/003-backend-shopping/contracts/api.md`), the 004 contract (admin variant stock),
and the tools on the developer's machine (2026-11-30). Developer decisions from the `/speckit-plan`
input are recorded as decisions; the findings below fill the gaps they left open.

## R1. Guest cart store (browser)

- **Decision**: one client module `lib/cart/guest-cart-store.ts` over `localStorage` key
  `store_guest_cart_v1`, holding `{ "lines": [{ "variantId", "slug", "quantity" }] }`. Every read
  goes through `normalizeGuestLines` (zod, pure): invalid entries dropped, duplicate variants
  combined (quantities added, capped at 5), cut to the first 30 lines. A read that had to be
  cleaned is written back, so the stored copy heals.
- **Subscription**: `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`.
  `getSnapshot` returns a cached, frozen array that only changes on a write or a `storage` event
  (React requires a stable snapshot, or it re-renders forever). `getServerSnapshot` returns an empty
  cart, so the server and the first client render match (count 0) and React then switches to the
  real value without a hydration error.
- **Cross-tab**: `window` `storage` events for our key invalidate the cache and notify subscribers
  (a write in the same tab notifies directly; `storage` fires only in other tabs).
- **Blocked storage**: every `localStorage` access is in `try/catch`; on the first failure the
  store switches to an in-memory array for the rest of the page's life and shows no error.
- **Add rule** (pure `addGuestLine(lines, entry, maxQuantity)`): new quantity = existing + added,
  capped at `min(maxQuantity, 5)`. Results: `added`, `capped` (some added, cap reached), `atLimit`
  (nothing added), `cartFull` (a 31st different variant). AC 3: Black/M (max 1) ×1 → `added`;
  again → `atLimit`, message "You already have the most you can buy of this item (1)."
- **Over-limit lines stay** (spec Assumptions, confirmed): the store never lowers a quantity on its
  own; the resolver reports `quantityReduced`, and the visitor lowers or removes it.
- **Alternatives rejected**: React context (does not sync tabs, needs a provider around every
  island); a third-party store library (not approved).

## R2. Guest cart resolver (Server Action)

- **Decision**: `resolveGuestCartAction(input)` in `lib/cart/guest-actions.ts`. Validates on the
  server with `guestLinesSchema` (≤ 30 lines; `variantId` positive integer ≤ 2³¹−1; slug
  `^[a-z0-9]+(?:-[a-z0-9]+)*$`, ≤ 200 chars; quantity integer 1–5; no duplicate variants). Invalid
  input → `{ ok: false }` (the cart page shows a generic error and a "Clear cart" button).
- **Loading**: distinct slugs (≤ 30) → `getProduct(slug)` in parallel with `Promise.all`. The 005
  "cached product call" is a React `cache()` wrapper inside the product page and `apiFetch` is
  `no-store`, so there is no cross-request cache to reuse; de-duplicating slugs within the call
  gives the same effect (one call per product). A network or unexpected error on any product →
  `{ ok: false }`; a `null` product (unknown or inactive) → its lines are `unavailable`.
- **Status rules** — one pure function `lineStatus` shared with the server cart mapping, mirroring
  003 FR-003: product missing/inactive or variant id not in the product → `unavailable`;
  `maxQuantity` 0 → `outOfStock`; quantity > `maxQuantity` → `quantityReduced`; else `available`.
  With `maxQuantity = min(stock, 5)` and quantity ≤ 5, "quantity > maxQuantity" equals 003's
  "stock below the cart quantity".
- **Resolved line**: name, slug, color and size names (looked up by the variant's `colorId` /
  `sizeId`), current price, line total, image (the color's main image, else its first, else the
  placeholder; made absolute with the 005 `imageSrc`), quantity, `maxQuantity`, status. Subtotal =
  sum of `available` line totals; no shipping (FR-012).
- **Why a Server Action** (developer decision): the browser may only call the store (constitution
  III); a Server Action is the store's own endpoint, already covered by the proxy and by the e2e
  network check. Each call makes at most 30 public catalog requests; acceptable for the proof of
  concept.

## R3. One view model for both carts

- **Decision**: `CartView` / `CartLineView` (data-model.md) built by `fromServerCart(cart)` (customer)
  and by the resolver (guest). One presentational `CartLines` component renders both; the guest
  and customer containers pass different callbacks (store writes vs. Server Actions). Customer
  lines key on `itemId`, guest lines on `variantId`.
- **Header count** (spec Assumptions, confirmed): `unitCount = Σ quantity` over all lines, not the
  API's `itemCount` (lines). AC 1: ×2 → 2.

## R4. Merge on login/register: the redirect problem (critical design)

- **Problem**: the 005 `loginAction` / `registerAction` end with `redirect()`. A Server Action that
  redirects returns no value to the caller, but the browser must know whether the merge succeeded
  (to clear `localStorage`) and what was adjusted (to show the summary). The target page can be any
  safe `returnUrl`.
- **Decision** (developer, refined here):
  1. The forms send `guestCart: GuestLine[]` with the credentials (read from the store at submit).
  2. After the API login/register succeeds, the action writes the session cookies (005), then, if
     the role is Customer and `guestCart` is non-empty and valid, calls `POST /api/cart/merge`.
  3. **Token for the merge**: passed explicitly, `apiFetch(..., { accessToken: auth.accessToken })`
     (new optional field on `ApiRequest`, used instead of the cookie when present). Reading back a
     cookie set earlier in the same action is not something the 005 code relies on anywhere, so it
     is not relied on here either. The change is additive: existing callers do not pass it.
  4. The action writes the flash cookie `store_merge_result` (below) and then redirects exactly as
     in 005.
  5. A client component `MergeResultNotice`, mounted once in the root layout, runs on mount and on
     every `pathname` change: reads `document.cookie`, deletes the cookie (`Max-Age=0`, path `/`),
     then: `ok: true` → `clearGuestCart()`; adjustments → shows the summary (dismissible, hidden on
     the next pathname change). It remembers processed ids, so a re-render never repeats it.
- **Why the client reads the cookie itself**: App Router keeps the root layout mounted on soft
  navigation, so a prop from the layout would not reliably change after the redirect; a pathname
  effect does (the redirect target is never `/login` or `/register`, so the pathname always
  changes).
- **Cookie**: `store_merge_result`, value `encodeURIComponent(JSON)` of
  `{ id, ok, adjustments: [{ name, reason, quantity }] }`; `Max-Age=60`, `Path=/`, `SameSite=Lax`,
  `Secure` in production, **not** `httpOnly` (the browser must read and delete it). `name` comes
  from the API's product details for the guest line's slug (null when the product is unknown or the
  variant is not in it → "An item"); the browser's stored values are never echoed back. If the
  encoded value would exceed 3,000 characters, names are dropped from the tail entries and the
  summary says "and N more items".
- **Failures**: merge throws (any `ApiError`, network) → cookie `{ ok: false, adjustments: [] }`;
  the guest cart stays; login still redirects. Admin login or empty guest cart → no merge and no
  cookie (guest cart untouched).
- **Constitution III check**: III requires the **JWT** in an httpOnly cookie and forbids the
  browser calling the API. This cookie holds no token, no secret and no personal data: only a random
  id, a boolean, product names (public catalog data) and reason codes, alive 60 seconds. It is set by
  the store on its own domain and never sent to the API. So III is not touched; it is recorded here
  as the reason it is allowed.
- **Alternatives rejected**: return data instead of redirecting (would change the 005 login flow
  and its tests, and the client would then have to navigate, duplicating `safeReturnUrl`); merge
  from the landing page (needs the guest lines on the server after the redirect, i.e. a second
  round trip and a cookie carrying the cart); an httpOnly cookie read by the layout (the root
  layout prop does not change on soft navigation, and deleting it would need another action).

## R5. Refreshing server-rendered parts after a change

- **Decision**: every Server Action that changes the cart or an order calls
  `revalidatePath('/', 'layout')` (from `next/cache`) before returning or redirecting. That
  re-renders the root layout (header count) and the current page; it also works when the action
  ends with `redirect()` (checkout → confirmation; `refresh()` is only for actions that do not
  redirect, so one call everywhere is simpler).
- **Guest changes** need no server refresh: the header count and the cart page subscribe to the
  store.
- **Login/register**: 005 already re-renders the layout after the session cookies are set (the
  header shows the user's name); the customer count comes with that render.

## R6. Header cart slot

- **Decision**: the root layout passes `cart: { mode: 'guest' } | { mode: 'customer', count } |
  { mode: 'none' }` to `SiteHeader` → `CartSlot`. Customer count: `getCart()` on the server for
  Customer sessions only; any error (401, network) → icon without a number, never a broken page.
  Visitor: `GuestCartCount` (client) from the store. Admin: nothing rendered (FR-003).
- The icon links to `/cart` and has an accessible name "Cart, N items".

## R7. Route rules

- **Decision**: extend the pure `decideRoute` table (005 R6): `/checkout` like `/account`
  (visitor → login with `returnUrl`; admin → `/admin`; customer → next); `/cart` → admin →
  `/admin`, everyone else next. `/account/orders/**` is already under `/account`. Pages still check
  the session themselves (005 pattern) and send a 401 from the API to `/auth/session-ended`.

## R8. Messages after a redirect to `/cart`

- **Decision**: one approach, a query flag: `/cart?notice=empty` (cart empty: from `/checkout` or a
  `cartEmpty` checkout result) and `/cart?notice=unavailable` (cart cannot be checked out). Parsed
  with a zod enum and `.catch(undefined)`; unknown values are ignored. Simple, server-rendered,
  testable, no extra cookie. (The merge summary needs a cookie only because its target page is
  arbitrary and the data is a list.)

## R9. Customer cart and order actions

- **Decision**: `lib/cart/actions.ts` (`addToCartAction`, `updateCartItemAction`,
  `removeCartItemAction`, `clearCartAction`) and `lib/orders/actions.ts` (`placeOrderAction`,
  `cancelOrderAction`). Each validates input with zod first, calls `lib/api/cart.ts` /
  `lib/api/orders.ts`, maps `ApiError` to `{ ok: false, message }` with `friendlyMessage` (extended
  with the 003 codes), and revalidates (R5). A 401 → `redirect('/auth/session-ended?returnUrl=…')`
  with the page's path (the product page passes its path; it is re-checked with `safeReturnUrl`).
- **`insufficientStock`**: message includes `details.maxQuantity`, which is the total the cart may
  hold for that variant (not what is left to add): "Only n available in total." for both add and
  update, or "This size is out of stock." for 0. `maxQuantityExceeded`: "You can buy at most 5 of
  each item."
- **Checkout results** (FR-027): success → `revalidatePath` then
  `redirect('/account/orders/<id>?placed=1')`; `cartChanged` → the action reads `GET /api/cart`
  and matches `details.items[].itemId` to the lines, returning `{ name, colorName, sizeName, status,
  maxQuantity }` per item (unmatched → "An item"); `cartEmpty` → `redirect('/cart?notice=empty')`;
  `checkoutConflict` → "Please try again."; `validationFailed` → field errors on the matching fields
  (form field names equal the API's: `shippingName`, `shippingPhone`, `city`, `addressLine`,
  `notes`).
- **Double submit**: the form disables the button while the transition is pending (005 pattern:
  `useTransition`) and also keeps a `submitting` ref set synchronously in the submit handler, so a
  second click before React re-renders is ignored. The backend also guarantees one order (003
  FR-019).
- **Cancel** (FR-031): `cancelOrderAction(orderId)` → success or `orderCannotBeCancelled` both
  revalidate (the page shows the current status); the latter also returns its message;
  `orderConflict` → "Please try again."; `orderNotFound` → "We couldn't find that order."

## R10. Forms and validation rules

- **Decision**: `lib/validation/checkout-schema.ts` with 003 FR-014 rules (trimmed strings: name
  2–100, phone ≤ 20 `^\+?[0-9]+$`, city 2–100, address 5–300, notes ≤ 500 optional, empty →
  omitted). The phone rule is shared with registration by exporting it from
  `auth-schemas.ts` (one definition; `registerSchema` behaviour unchanged). Used by
  react-hook-form in the browser and again in `placeOrderAction`.
- **Order id in the URL**: `^[1-9][0-9]{0,9}$` and ≤ 2³¹−1, else `notFound()` before any API call;
  `orderNotFound` from the API → `notFound()` too.
- **Orders page number**: zod `coerce.number().int().min(1).catch(1)`; beyond the last page → the
  empty message with a link to page 1.

## R11. UI pieces

- **Decision**: generate the shadcn `alert-dialog` component (built on `radix-ui`, already
  approved) for "Clear cart" and "Cancel order" confirmations. Short confirmations and errors are
  inline `role="status"` / `role="alert"` messages next to the control; no toast library (not
  approved, not needed). Status labels: `lib/orders/status.ts`
  (`Pending → "Pending"`, … `Cancelled → "Cancelled"`) with a badge variant per status.

## R12. End-to-end database reset (FR-038)

- **Finding**: Playwright starts the `webServer` processes **before** `globalSetup`, so dropping
  the database in `globalSetup` would remove it under a running API (whose startup migrations and
  seeding have already run).
- **Decision**: the API `webServer` command becomes
  `node e2e/reset-database.mts && dotnet run --project ../backend/src/Store.API --launch-profile http`.
  The script runs before the API starts; the API then creates, migrates and seeds
  `OnlineStore_E2E` on startup (Development, as in 005). Node 24 runs the `.mts` file directly (type
  stripping); the `.mts` extension makes it an ES module without `"type": "module"` in
  `package.json` (a `.ts` file made Node warn on every run). It imports only `node:child_process`
  and `node:url`.
- **Tool**: `sqlcmd` (ODBC 17, already installed at
  `C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\170\Tools\Binn`). The global `dotnet ef` on
  the machine is 6.0.36, too old for EF Core 10, and there is no local tool manifest; adding one
  would be a new dependency. No new package is needed.
- **Guard**: the script parses `E2E_SQL_CONNECTION`, requires `Database=OnlineStore_E2E` exactly
  (case-insensitive) and `Integrated Security=true` (or `Trusted_Connection`), and refuses anything
  else with a clear message. The database name in the SQL is a constant in the script, never taken
  from the environment. Command: `sqlcmd -S <server> -d master -E -C -b -Q "IF DB_ID(N'OnlineStore_E2E')
  IS NOT NULL BEGIN ALTER DATABASE [OnlineStore_E2E] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP
  DATABASE [OnlineStore_E2E]; END"`. The guard (pure function) is unit-tested.
- **Isolation**: `playwright.config.ts` already runs one worker, not fully parallel (005), so specs
  run serially. Every test that places or cancels orders registers a new customer
  (`registerNewCustomer` fixture, unique `e2e-<timestamp>-<random>@store.test`). Stock-changing
  tests use variants no other spec reads.

## R13. AC 7 without SQL

- **Decision** (developer): the test changes the data from Node, through the API as the admin: a
  standalone `request.newContext({ baseURL: API_ORIGIN })` from `@playwright/test` (not the
  browser context's `request`, so the 005 network guard on the browser context sees nothing), logs in
  as the admin, reads the product's variants (`GET /api/admin/products/{id}`) and sets a variant's
  stock to 0 (`PUT /api/admin/variants/{id}` with its `version`). The customer then places the
  order: 409 `cartChanged` with that item `outOfStock`, no order created.
- **Why stock 0 rather than deactivating**: it changes no product counts that the 005 browse tests
  assert, and the spec's "became unavailable … sees which item changed" is met by `outOfStock`.
  The variant used is one no other spec touches (chosen in tasks); the next run starts from a fresh
  seed anyway.

## R14. Tests

- **Vitest + MSW** (005 setup): new handlers for `/api/cart*`, `/api/cart/merge`, `/api/orders*`;
  fixtures built from the 001 seed values used in the ACs (Basic Ribbed Top White/S price 300;
  Classic Cotton T-Shirt Black/M max 1, White/L max 0).
- **Store tests** run in jsdom with its `localStorage`, cleared between tests; blocked storage is
  simulated by stubbing `localStorage.getItem/setItem` to throw; cross-tab by dispatching a
  `StorageEvent`.
- **Regression**: 005 tests that change: `site-header`, `layout`, `product-view`, `product-page`,
  `account-page`, `login-form`, `register-form`, `actions` (merge + cookie), `route-rules`, `proxy`,
  `client` (`accessToken` override), `auth-schemas` (shared phone rule), `error-messages` (new
  codes). They are updated in the same task as the change (developer memory: fix commits keep
  tests green).
- **Coverage**: ≥ 80% lines and branches on changed `src/**` (Vitest v8, 005 exclusions; the new
  `components/ui/alert-dialog.tsx` is generated and excluded).
