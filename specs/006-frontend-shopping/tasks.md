---

description: "Task list for 006-frontend-shopping: Cart, Checkout & Customer Orders"
---

# Tasks: Frontend Shopping — Cart, Checkout & Customer Orders

**Input**: Design documents from `/specs/006-frontend-shopping/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/server-actions.md](contracts/server-actions.md),
[contracts/routes.md](contracts/routes.md), [contracts/browser-state.md](contracts/browser-state.md),
[quickstart.md](quickstart.md)

**Tests**: Required (spec FR-037, FR-038; developer's rules; constitution frontend coverage: 80%
lines and branches on changed code, excluding `src/components/ui/**`, config files and type-only
files). As in 005, **each task includes its own tests** (Vitest under `frontend/tests/` mirroring
`src/`, MSW for the API), so every commit has passing, covering tests. Playwright specs are separate
tasks at the end of each story. When a task changes 005 behaviour, it updates the affected 005
tests in the same task (plan.md "Regression impact").

**Work items**: each task ID is the work item, written `#F006-<task>`
(e.g. `feat #F006-T008 add guest cart lines`). Exactly one task per commit; a task with no code
change produces no commit. Commits outside this list use `#F006`. The PR into `develop` includes
`Refs #11` (constitution 1.8.1). `tasks.md` `[X]` marks are committed once at the end
(`docs #F006 ...`).

**Explain in the report** (merge and checkout handling): T022 (merge across the redirect) and T027
(checkout results) need a short explanation of the implementation alongside their tests.

**Rules for every task**: Node 24; no new npm package (plan.md Technical Context); Server
Components by default, `'use client'` only for interactive parts; new modules under
`src/lib/api/**` and every Server Action module start with `import 'server-only'` or
`'use server'`; pure modules (`lib/cart/guest-lines.ts`, `line-status.ts`, `cart-view.ts`,
`lib/auth/merge-cookie.ts`, `lib/orders/status.ts`, `order-id.ts`, validation schemas) import
nothing server-only; no client-side fetch to the API; every Server Action validates its input with
zod first (FR-035); nothing under `backend/` changes. Before each commit: `npm run lint`,
`npm run typecheck` and `npm run test` pass in `frontend/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US5)
- Paths are relative to `frontend/` unless they start with `specs/` or `backend/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The confirmation dialog component and the fresh-database e2e setup

- [X] T001 [P] Add the shadcn `alert-dialog` component with `npx shadcn@4.23.1 add alert-dialog` into `src/components/ui/alert-dialog.tsx` (research R11); confirm `package.json` and `package-lock.json` gained no new package (it uses `radix-ui`, already installed); if the CLI wants to add a package, stop and ask
- [X] T002 Reset the e2e database before every run (research R12, FR-038): `e2e/reset-database.mts` (Node 24 runs it directly; `.mts` so Node needs no `"type"` in package.json) exporting a pure `parseResetTarget(connection)` that returns the server name and refuses, with a clear message, a missing `E2E_SQL_CONNECTION`, any database other than `OnlineStore_E2E` (case-insensitive), or a connection without `Integrated Security=true`/`Trusted_Connection=true`; when run as a script it calls `sqlcmd -S <server> -d master -E -C -b -Q "<drop if exists, SINGLE_USER WITH ROLLBACK IMMEDIATE>"` with the database name as a constant, and exits non-zero on failure. Change `playwright.config.ts` so the API `webServer` command is `node e2e/reset-database.mts && dotnet run --project ../backend/src/Store.API --launch-profile http` (everything else unchanged). Tests: `tests/e2e/reset-database.test.ts` for `parseResetTarget` (valid; `OnlineStore`; another name; SQL auth; missing `Database`; `Data Source`/`Initial Catalog` spellings). Verify `npm run test:e2e` still passes the 005 specs on a freshly dropped database
- [X] T003 [P] Extend `e2e/fixtures.ts`: `registerNewCustomer(page)` (registers `e2e-<timestamp>-<random>@store.test` through the register form with valid details and returns the email), `adminApi()` (a standalone `request.newContext({ baseURL: API_ORIGIN })` from `@playwright/test`, not the browser context's `request`, logged in as the admin with `E2E_ADMIN_PASSWORD`; exposes `setVariantStock(productId, variantId, stock)` via `GET /api/admin/products/{id}` + `PUT /api/admin/variants/{id}` with its `version` — research R13), and `readGuestCart(page)` (reads `localStorage.store_guest_cart_v1`); keep the existing network guard and `loginAs`; `e2e/smoke.spec.ts` still passes

**Checkpoint**: `lint`, `typecheck`, `test` pass; `test:e2e` starts from a dropped `OnlineStore_E2E` and the 005 specs pass

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: API types and calls, the shared cart model, guest line rules, route rules, and the
shared cart line components

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 [P] Add the 003 API types to `src/lib/api/types.ts` exactly as data-model.md "API types added (003)" (`CartLineStatus`, `CartItem`, `Cart`, `MergeAdjustment`, `MergeResult`, `OrderStatus`, `OrderSummary`, `OrderItem`, `OrderDetails`, `PlaceOrderInput`, `InsufficientStockDetails`, `CartChangedDetails`), including the nullable and enum fields data-model.md `CartItem.imageUrl`, `CartItem.status`, `OrderDetails.notes`, `OrderDetails.status` and `MergeAdjustment.reason`, and add the 003 codes to `src/lib/api/error-messages.ts` with the texts in contracts/server-actions.md (tables and "Error map additions"); update `tests/lib/api/error-messages.test.ts` (every new code, unknown code still generic)
- [X] T005 [P] Add the optional `accessToken?: string` to `ApiRequest` in `src/lib/api/client.ts`: when present it is sent as the Bearer header instead of the cookie (research R4 step 3); existing callers unchanged. Tests in `tests/lib/api/client.test.ts`: override wins over the cookie; without it the cookie is used as before; `auth: false` with no override sends no header
- [X] T006 Add server-only API wrappers `src/lib/api/cart.ts` (`getCart`, `addCartItem`, `updateCartItem`, `removeCartItem`, `clearCart`, `mergeCart(items, accessToken)`) and `src/lib/api/orders.ts` (`placeOrder`, `getOrders(page)` with `pageSize` 10, `getOrder(id)` returning null on `orderNotFound`, `cancelOrder(id)`), all with `auth: true`, per specs/003-backend-shopping/contracts/api.md; add MSW handlers for every 003 endpoint to `tests/msw/handlers.ts` (stateful per test: cart lines, orders, call counters; error injection per route) and fixtures `tests/fixtures/cart.ts` (Basic Ribbed Top White/S price 300; Classic Cotton T-Shirt Black/M max 1; White/L max 0; empty cart) and `tests/fixtures/orders.ts` (Pending with `canCancel`, Confirmed ORD-0006, a paged list); tests `tests/lib/api/cart.test.ts`, `tests/lib/api/orders.test.ts` (paths, methods, bodies, Bearer, `orderNotFound` → null, other errors rethrown)
- [X] T007 [P] Add the shared cart model: `src/lib/cart/line-status.ts` (`lineStatus({ productFound, variantFound, maxQuantity, quantity })`, rule order in research R2) and `src/lib/cart/cart-view.ts` (`CartLineView`/`CartView` per data-model.md "View models" — `CartLineView.key`, `.itemId`, `.variantId`, `.slug`, `.productName`, `.colorName`, `.sizeName`, `.unitPrice`, `.lineTotal`, `.imageSrc`, `.status`; `CartView.unitCount`, `.subtotal`, `.shipping`; `fromServerCart(cart, imagesBaseUrl)` using the 005 `imageSrc`; `unitCount` = Σ quantity, not `itemCount` — research R3). Tests: every status branch; `fromServerCart` keys, image placeholder for null `imageUrl`, `unitCount` 2 for one line ×2, shipping block copied from the API
- [X] T008 [P] Add pure guest line rules in `src/lib/cart/guest-lines.ts`: `guestLineSchema`/`guestLinesSchema` for data-model.md Guest cart `variantId`, `slug`, `quantity` (the lines schema also rejects more than 30 lines and duplicate variants, for server input); `normalizeGuestLines(raw)` (drop invalid, combine duplicates capped at 5, first 30 — data-model.md "Normalization"); `addGuestLine(lines, entry, maxQuantity)` → `added | capped | atLimit | cartFull` (research R1 "Add rule"); `setGuestQuantity`, `removeGuestLine`, `guestUnitCount`. Tests: malformed JSON shapes, bad ids/slugs/quantities, 40 lines → 30, duplicates → sum capped at 5, AC 3 (`maxQuantity` 1 added twice → `atLimit`, quantity 1), cap at 5 when `maxQuantity` 5, 31st variant → `cartFull`, set/remove/unknown variant
- [X] T009 [P] Extend `decideRoute` in `src/lib/auth/route-rules.ts` with the rows in contracts/routes.md "Route rules" (`/checkout` visitor → `/login?returnUrl=%2Fcheckout`, admin → `/admin`, customer → next; `/cart` admin → `/admin`, others next) — research R7; update `tests/lib/auth/route-rules.test.ts` (new rows, query kept in `returnUrl`, `/cartx` not matched) and `tests/proxy.test.ts` (one redirect case each)
- [X] T010 Add the shared presentational cart components (no data access; callbacks via props): `src/components/cart/cart-line.tsx` (image via `next/image` with 005 `imageAlt`; name linking to `/products/<slug>` only when `CartLineView.slug` is set, "Unavailable item" when `CartLineView.productName` is null; color and size hidden when null; price and line total hidden when `CartLineView.unitPrice` / `.lineTotal` are null; stepper reusing the 005 quantity pattern that shows the stored quantity, "−" down to 1, "+" enabled only while the quantity is below `maxQuantity` (so a `quantityReduced` line can only go down); line total, remove button, status message per `CartLineView.status`: reduced "Only n left — lower the quantity", out of stock, no longer available; non-buyable lines show only remove), `src/components/cart/cart-lines.tsx` (list), `src/components/cart/cart-summary.tsx` (subtotal; `CartView.shipping` null → "Shipping is added at checkout."; else shipping fee and total; slot for the checkout action), `src/components/cart/clear-cart-button.tsx` (`AlertDialog` confirmation, calls `onConfirm`), `src/components/cart/cart-notice.tsx` (data-model.md "URL state" `/cart` `notice`: `empty` → "Your cart is empty.", `unavailable` → "Some items in your cart need your attention before checkout."). Tests under `tests/components/cart/` for each: rendering per status, null fields of an unavailable guest line, stepper bounds (including a reduced line above its max), callbacks, dialog confirm/cancel, both summary modes, unknown notice ignored

**Checkpoint**: foundation ready; user stories can start

---

## Phase 3: User Story 1 - Visitor fills a cart without an account (Priority: P1) 🎯 MVP

**Goal**: visitors add to a browser-kept cart, see the header count at once, in every tab, and see
a resolved cart with current prices and a subtotal.

**Independent Test**: with the seeded store and no login, add variants on product pages, reload,
open a second tab, and open `/cart` (spec US1).

- [X] T011 [US1] Add the client guest cart store `src/lib/cart/guest-cart-store.ts` per contracts/browser-state.md "Guest cart store" (key `store_guest_cart_v1`; normalized reads via `normalizeGuestLines`, healed write-back; cached frozen snapshot; `useSyncExternalStore` with server snapshot `[]`; same-tab notify on write; `storage` event for the key from other tabs; in-memory fallback when `localStorage` throws — research R1). Tests `tests/lib/cart/guest-cart-store.test.ts` (jsdom): persistence across a fresh module read, add/set/remove/clear, snapshot identity stable between reads, `StorageEvent` updates subscribers, other keys ignored, malformed stored value cleaned, `getItem`/`setItem` throwing → memory fallback with no error, `useGuestUnitCount` via a test component
- [X] T012 [US1] Add the guest cart resolver `src/lib/cart/guest-actions.ts` (`'use server'`, `resolveGuestCartAction`) per contracts/server-actions.md "Guest cart" and research R2: validate with `guestLinesSchema`; one `getProduct` per distinct slug in parallel; map each line to `CartLineView` (data-model.md "View models"; color/size names by the variant's ids; color main image else first else placeholder; `lineStatus`; order kept); subtotal of available lines; `shipping: null`. Tests `tests/lib/cart/guest-actions.test.ts` with MSW: AC 1 (White/S ×2 → available, line total 600, subtotal 600, unitCount 2), unknown slug and variant not in product → `unavailable`, `maxQuantity` 0 → `outOfStock`, quantity above max → `quantityReduced` and excluded from subtotal, two lines of one product → one API call, empty input, invalid input (31 lines, bad slug, quantity 6, duplicate) → `{ ok: false }` with no API call, network error → `{ ok: false }`
- [X] T013 [US1] Fill the header cart slot: `src/components/layout/cart-slot.tsx` takes `cart: { mode: 'guest' } | { mode: 'customer'; count: number | null } | { mode: 'none' }` (research R6): `none` renders nothing; `customer` a link to `/cart` with the count; `guest` renders `src/components/layout/guest-cart-count.tsx` (client, `useGuestUnitCount`, same link); accessible name "Cart, N items" (contracts/routes.md "Accessibility"). `src/components/layout/site-header.tsx` passes `cart` through; `src/app/layout.tsx` passes `guest` for visitors and `none` for admins (customers get `customer` with `count: null` until T019). Update `tests/components/layout/site-header.test.tsx`, `tests/app/layout.test.tsx`; new `tests/components/layout/cart-slot.test.tsx`, `guest-cart-count.test.tsx` (count follows the store, 0 on first render)
- [X] T014 [US1] Wire add-to-cart for visitors: `src/components/product/add-to-cart.tsx` (client; props `mode: 'guest' | 'customer' | 'none'`, `variant` (id, `maxQuantity`) or null, `slug`, `quantity`; disabled until a color and an in-stock size are chosen — FR-004; guest mode calls `addToGuestCart` and shows the result next to the button: `added`/`capped` "Added to your cart." (plus the limit for `capped`), `atLimit` "You already have the most you can buy of this item (n).", `cartFull` "Your cart is full (30 different items)."); `src/components/product/product-view.tsx` replaces the reserved `add-to-cart` slot with it and takes a `cartMode` prop; `src/app/(store)/products/[slug]/page.tsx` passes `guest` for visitors, `none` for admins (customer mode wired in T018). Update `tests/components/product/product-view.test.tsx`, `tests/app/product-page.test.tsx`; new `tests/components/product/add-to-cart.test.tsx` (disabled without size; AC 3 second add message; capped; full; `none` renders nothing)
- [X] T015 [US1] Add `/cart` for visitors: `src/app/(store)/cart/page.tsx` (server; parses `notice` per data-model.md "URL state" `/cart` `notice` with a zod enum `.catch(undefined)` and shows `CartNotice`; visitors render `GuestCartView`; Customer sessions render the server cart read-only — `getCart()` → `fromServerCart` → `CartLines` without controls + `CartSummary`, 401 → `/auth/session-ended?returnUrl=%2Fcart` — so customers never see the guest cart (FR-002); T020 adds the controls) and `src/components/cart/guest-cart-view.tsx` (client: reads the store, calls `resolveGuestCartAction` whenever the lines change, renders `CartLines` + `CartSummary`; quantity and remove write to the store; "Clear cart" via `ClearCartButton` → `clearGuestCart`; checkout action is a link "Log in to check out" → `/login?returnUrl=%2Fcheckout` — FR-016; empty state with "Keep shopping" → `/products` — FR-017; resolver failure → generic message with a "Clear cart" button). Tests `tests/app/cart-page.test.tsx` (visitor branch; customer branch read-only from the server cart, never the guest cart; 401 redirect), `tests/components/cart/guest-cart-view.test.tsx` (resolved lines and subtotal 600 with the shipping note, quantity change re-resolves, remove, clear after confirm, empty, error state, notice shown)
- [X] T016 [US1] E2E `e2e/cart.spec.ts`: AC 1 (visitor adds Basic Ribbed Top White/S ×2 → header 2, `/cart` line and subtotal 600 EGP with the shipping note), AC 2 (reload keeps 2; a second page in the same context shows 2; changing the quantity in one page updates the other's count), AC 3 (Classic Cotton T-Shirt Black/M added twice → quantity 1 and the limit message); network guard active

**Checkpoint**: US1 works on its own (MVP)

---

## Phase 4: User Story 2 - Customer keeps the cart after logging in (Priority: P1)

**Goal**: customers use the server cart; logging in or registering merges the guest cart, clears
it only on success, and shows what was adjusted.

**Independent Test**: fill a guest cart, log in (and separately register), compare server cart,
browser storage and header count; then add, change and remove lines as a customer (spec US2).

- [X] T017 [US2] Add customer cart actions `src/lib/cart/actions.ts` (`'use server'`: `addToCartAction`, `updateCartItemAction`, `removeCartItemAction`, `clearCartAction`) per contracts/server-actions.md "Customer cart" and research R9: zod input, API call, `revalidatePath('/', 'layout')` (research R5), messages from the table (`insufficientStock`: "Only n available in total." with n = `details.maxQuantity`, the same text for add and update; n = 0 → "This size is out of stock."), 401 → `/auth/session-ended?returnUrl=` (`returnPath` through `safeReturnUrl`, `/cart` for the others). Tests `tests/lib/cart/actions.test.ts` (MSW): success + revalidate called, each error code → its message, `cartItemNotFound` on remove treated as success, invalid input → no API call, 401 → redirect with a safe return path, unsafe `returnPath` → fallback
- [X] T018 [US2] Customer mode for add-to-cart: `add-to-cart.tsx` calls `addToCartAction` with `useTransition` (button disabled while pending; message from the result next to the button; "Added to your cart." on success); the product page passes `customer` for Customer sessions and the page path as `returnPath`. Update `tests/components/product/add-to-cart.test.tsx`, `tests/app/product-page.test.tsx` (mode per role)
- [X] T019 [US2] Customer header count: `src/app/layout.tsx` calls `getCart()` for Customer sessions only and passes `{ mode: 'customer', count: fromServerCart(...).unitCount }`; any error → `count: null` (icon without a number, page still renders — research R6). Update `tests/app/layout.test.tsx` (customer count 2 for one line ×2; API error → no number; visitor and admin make no cart call)
- [X] T020 [US2] `/cart` controls for customers: the cart page's Customer branch (T015) now renders `src/components/cart/customer-cart-view.tsx` (client: `CartLines` with `updateCartItemAction`/`removeCartItemAction`, `ClearCartButton` → `clearCartAction`, inline error messages, pending states; `CartSummary` with shipping and total; "Checkout" link to `/checkout` enabled only when `canCheckout` — FR-015). Tests `tests/components/cart/customer-cart-view.test.tsx` (actions called with item ids, error message shown, checkout disabled when `canCheckout` false) and the customer branch in `tests/app/cart-page.test.tsx` (lines with controls, 600/50/650, empty state)
- [X] T021 [P] [US2] Add the pure flash cookie codec `src/lib/auth/merge-cookie.ts`: name `store_merge_result`, attributes per contracts/browser-state.md "Merge flash cookie", `encodeMergeResult` / `decodeMergeResult` for data-model.md Merge flash cookie `id`, `ok`, `adjustments` (`name`, `reason`, `quantity`) and `more` (zod on decode; names dropped from tail entries and counted in `more` when the encoded value would exceed 3,000 characters — research R4). Tests `tests/lib/auth/merge-cookie.test.ts`: round trip, invalid JSON/shape → null, unknown reason → null, size cap with 30 long names, value contains no token-like fields
- [X] T022 [US2] Merge on login and register in `src/lib/auth/actions.ts` (research R4, contracts/server-actions.md "Login / register"): read data-model.md Form models Login/register `guestCart` from the input and validate with `guestLinesSchema` (invalid or empty → no merge); after `writeSession`, for Customers only, call `mergeCart(lines, auth.accessToken)`; name adjustments via `getProduct(slug)` of the matching guest line (null when unknown or the variant is not in it); write `store_merge_result` (`ok: true` with adjustments, or `ok: false` on any error) with the attributes from T021 (`Secure` in production); then redirect exactly as in 005. Login and register failures unchanged. Explain the flow in the report. Tests in `tests/lib/auth/actions.test.ts`: merge ok (cookie `ok: true`, no adjustments), adjustments named (out of stock, unknown variant → null name, quantity reduced), merge fails (cookie `ok: false`, redirect still happens, session cookies written), admin (no merge call, no cookie), empty and invalid guest cart (no call, no cookie), the merge request carries the new access token, register merges the same way; all existing 005 cases still pass
- [X] T023 [US2] Send the guest cart from the forms: `src/components/auth/login-form.tsx` and `register-form.tsx` add data-model.md Form models Login/register `guestCart` (`readGuestCart()`) to the action input at submit. Update `tests/components/auth/login-form.test.tsx`, `register-form.test.tsx` (input includes the stored lines; empty array when none; existing error cases unchanged)
- [X] T024 [US2] Add `src/components/layout/merge-result-notice.tsx` (client) per contracts/browser-state.md "Merge flash cookie" steps 1–4: on mount and on each `usePathname` change read `document.cookie`, decode with `decodeMergeResult`, delete the cookie, skip processed ids, `ok: true` → `clearGuestCart()`, adjustments → dismissible summary (`role="status"`; one line per entry with the product name or "An item" and the reason text; "and N more items"), hidden on the next pathname change; mount it once in `src/app/layout.tsx` below the header. Tests `tests/components/layout/merge-result-notice.test.tsx`: ok clears the store and deletes the cookie, `ok: false` keeps the store, adjustments listed, same id not processed twice, invalid cookie deleted and ignored, dismiss, hidden after a pathname change; update `tests/app/layout.test.tsx`
- [X] T025 [US2] E2E `e2e/merge.spec.ts`: AC 4 (register a new customer and log out; as a visitor fill a guest cart; log in with that customer → `/cart` shows the lines from the server, `readGuestCart` is empty, same header count), register with a guest cart merges too, a guest line for Classic Cotton T-Shirt White/L (out of stock; its size cannot be chosen in the UI, so the test writes the line straight into `localStorage.store_guest_cart_v1` with the variant id read from the admin API via `adminApi()`) shows the summary after landing and the line is not in the server cart, a customer adds to and edits the server cart from the product and cart pages, and `document.cookie` shows no token and no `store_merge_result` after landing (AC 12); network guard active

**Checkpoint**: US1 and US2 work independently

---

## Phase 5: User Story 3 - Customer checks out with cash on delivery (Priority: P1)

**Goal**: customers place a COD order from the server cart and see the confirmation; every
checkout result is handled.

**Independent Test**: as a newly registered customer, fill the cart and check out with valid and
invalid details and with a cart that changed meanwhile (spec US3).

- [X] T026 [P] [US3] Add `src/lib/validation/checkout-schema.ts` (`checkoutSchema`, `CheckoutField`) for data-model.md "Form models" Checkout `shippingName`, `shippingPhone`, `city`, `addressLine`, `notes` (empty `notes` omitted — research R10); export the phone rule from `src/lib/validation/auth-schemas.ts` and use it in both schemas (registration behaviour unchanged). Tests `tests/lib/validation/checkout-schema.test.ts` (each bound, trimming, letters in phone, empty notes omitted) and `tests/lib/validation/auth-schemas.test.ts` still passing
- [X] T027 [US3] Add `placeOrderAction` in `src/lib/orders/actions.ts` (`'use server'`) per contracts/server-actions.md "placeOrderAction" and research R9: invalid input → field errors without an API call; 201 → revalidate + `redirect('/account/orders/<id>?placed=1')`; `cartChanged` → `getCart()` and match `details.items[].itemId` (unmatched → "An item"); `cartEmpty` → revalidate + `redirect('/cart?notice=empty')`; `checkoutConflict` → "Please try again."; `validationFailed` → API field errors on the same field names; 401 → session ended (`/checkout`); other → generic. Explain the result handling in the report. Tests `tests/lib/orders/actions.test.ts` (MSW): one test per row, plus the posted body matches the trimmed input
- [X] T028 [US3] Add `/checkout`: `src/app/checkout/page.tsx` (server: no session → `/login?returnUrl=%2Fcheckout`; `getCart()`, 401 → `/auth/session-ended?returnUrl=%2Fcheckout`; no lines → `/cart?notice=empty`; `!canCheckout` → `/cart?notice=unavailable` — FR-024; read-only `CartLines` + `CartSummary`; "Payment: cash on delivery" text), `src/components/checkout/checkout-form.tsx` (client: react-hook-form + `checkoutSchema`, `shippingName` prefilled from the session's full name only; `useTransition` pending + a synchronous `submitting` ref so a second click is ignored — research R9; applies `fieldErrors`, `formError`, `changedItems`; keeps typed values on failure) and `src/components/checkout/changed-items.tsx` (each item: name, color/size, status text, amount still available; link "Review your cart" → `/cart`). Tests `tests/app/checkout-page.test.tsx` (redirects for visitor/empty/not checkout-able/401; summary 600/50/650; COD text; name prefilled), `tests/components/checkout/checkout-form.test.tsx` (browser validation per field, double click → one action call, each failure shape rendered, values kept), `tests/components/checkout/changed-items.test.tsx`
- [X] T029 [US3] Add the order details page with the confirmation: `src/lib/orders/order-id.ts` (`parseOrderId` for data-model.md "URL state" `/account/orders/[id]` `id`), `src/lib/orders/status.ts` (labels and badge variants per data-model.md "Order status labels"), `src/components/orders/order-status-badge.tsx`, `src/components/orders/order-details.tsx` (status, created/updated with `formatCairoDate`, shipping details, notes, snapshot items with line totals, subtotal, shipping, total — FR-030), `src/app/account/orders/[id]/page.tsx` (invalid id or `getOrder` null → `notFound()`; 401 → session ended with this path; `placed` per data-model.md "URL state" `placed` → thank-you banner with the order number and links "Keep shopping" → `/products` and "See all orders" → `/account/orders` — FR-028). Tests `tests/lib/orders/order-id.test.ts`, `status.test.ts`, `tests/components/orders/order-details.test.tsx`, `order-status-badge.test.tsx`, `tests/app/order-details-page.test.tsx` (placed banner on/off, 404 for `abc`, `0`, too large, unknown, Cairo dates)
- [X] T030 [US3] E2E `e2e/checkout.spec.ts` (stock-changing variants: only Basic Ribbed Top White/S for orders and Linen Summer Shirt Beige/M for AC 7 — never a Classic Cotton T-Shirt variant, which 005 `product.spec` checks, and no shoes, which 005 `browse.spec` filters by size): AC 5 (visitor with a guest cart opens `/checkout` → login → lands on `/checkout` with the merged cart), AC 6 (new customer, White/S ×2, valid details → confirmation with an ORD number greater than ORD-0008, total 650 EGP, items; `/cart` empty; header 0), AC 7 (new customer on `/checkout`; `adminApi().setVariantStock(...)` to 0 on Linen Summer Shirt Beige/M; Place order → the item is listed as out of stock with the link to the cart; `/account/orders` has no order), AC 11 (new customer with an empty cart opens `/checkout` → `/cart` with "Your cart is empty."), field errors for a phone with letters; network guard active

**Checkpoint**: US1–US3 work; the store can take orders

---

## Phase 6: User Story 4 - Customer sees and cancels their orders (Priority: P2)

**Goal**: customers list their orders, open one, and cancel a Pending one.

**Independent Test**: as a new customer with placed orders, list and open orders and cancel a
Pending one; as the demo customer, open the Confirmed ORD-0006 (spec US4).

- [X] T031 [P] [US4] Add `/account/orders`: `src/app/account/orders/page.tsx` (server; page per data-model.md "URL state" `/account/orders` `page`; `getOrders(page)`; 401 → session ended; empty list → "You have no orders yet." with "Start shopping"; page beyond the last → empty message with a link to page 1) and `src/components/orders/order-list.tsx` (order number linking to the details, `formatCairoDate`, status badge, item count, `formatMoney` total; stacked rows on phone widths; previous/next links keeping `page`). Tests `tests/app/orders-page.test.tsx` (newest-first order as returned, Cairo dates, invalid page → 1, empty, beyond last, 401 redirect), `tests/components/orders/order-list.test.tsx`
- [X] T032 [P] [US4] Link the orders from `/account`: `src/app/account/page.tsx` replaces "Your orders will appear here." with a "My orders" link to `/account/orders` (FR-033); update `tests/app/account-page.test.tsx`
- [X] T033 [US4] Add `cancelOrderAction` to `src/lib/orders/actions.ts` per contracts/server-actions.md "cancelOrderAction" (zod `orderId`; success and `orderCannotBeCancelled` revalidate; messages per the table; 401 → session ended with the order's path). Tests in `tests/lib/orders/actions.test.ts`: success, each error code, invalid id → no API call, 401
- [X] T034 [US4] Add `src/components/orders/cancel-order-button.tsx` (client: `AlertDialog` confirmation, `useTransition`, calls `cancelOrderAction`, shows the returned message with `role="alert"`) and render it in `order-details.tsx` only when `canCancel` (FR-031). Tests `tests/components/orders/cancel-order-button.test.tsx` (confirm calls the action once, cancel does nothing, message shown, disabled while pending) and `order-details.test.tsx` (button only when `canCancel`; Confirmed fixture has none)
- [X] T035 [US4] E2E `e2e/orders.spec.ts` (orders use only Satin Blouse White/M, ×1 each — not a variant any 005 or other 006 spec checks): AC 8 (new customer places two orders → `/account/orders` lists the newer first with Cairo-time dates; opening one shows its details), AC 9 (cancel the Pending order after confirming → status Cancelled and no cancel button; demo customer opens ORD-0006 → Confirmed, no cancel button), another customer's order id → 404 page; network guard active

**Checkpoint**: US1–US4 work

---

## Phase 7: User Story 5 - Admins never see a cart (Priority: P3)

**Goal**: admins see no cart icon or add-to-cart; `/cart` and `/checkout` send them to `/admin`.

**Independent Test**: log in as the admin and open the home page, a product page, `/cart` and
`/checkout` (spec US5).

- [X] T036 [US5] E2E `e2e/admin-no-cart.spec.ts`: AC 10 (admin on `/` and `/products/classic-cotton-t-shirt` → no cart link in the header and no add-to-cart button), `/cart` and `/checkout` → `/admin`; network guard active (the unit side is covered by T009, T013 and T014)

**Checkpoint**: all user stories work

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: coverage, the full regression run and the quickstart check

- [X] T037 Run `npm run test:coverage` and add tests where changed `src/**` files are below 80% lines or branches (no meaningless tests; if 80% cannot be reached, stop and ask); run `npm run lint`, `npm run typecheck`, `npm run build`, and the full `npm run test:e2e` (005 and 006 specs together on a fresh database); walk through specs/006-frontend-shopping/quickstart.md "Validate" and record any deviation; confirm `git diff --stat develop` touches nothing under `backend/`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none. T002 before any e2e task (T016, T025, T030, T035, T036); T003 before
  the e2e tasks that use its helpers.
- **Foundational (Phase 2)**: after Setup; blocks all stories. T006 needs T004; T010 needs T001
  and T007.
- **US1 (Phase 3)**: after Phase 2. T011 needs T008; T012 needs T007, T008; T013 needs T011;
  T014 needs T011; T015 needs T010–T012; T016 last.
- **US2 (Phase 4)**: after Phase 2; uses US1's slot (T013), add-to-cart (T014), cart page (T015)
  and store (T011). T017 → T018, T020; T019 after T013; T021 → T022 → T024; T023 needs T011;
  T025 last.
- **US3 (Phase 5)**: after Phase 2 and US2's merge (T022, for AC 5) and customer cart (T017,
  T020, for filling carts). T026 → T027 → T028; T029 independent of T026–T028 except the redirect
  target; T030 last.
- **US4 (Phase 6)**: needs T029 (details page) for T034; T031–T033 can start after Phase 2.
- **US5 (Phase 7)**: needs T009, T013, T014.
- **Polish (Phase 8)**: after all stories.

### User Story Dependencies

- **US1 (P1)**: independent after Phase 2.
- **US2 (P1)**: builds on US1's guest store, header slot, add-to-cart and cart page.
- **US3 (P1)**: needs US2 (server cart and merge) to fill carts and for AC 5.
- **US4 (P2)**: needs US3's order details page (T029); the list (T031) is independent.
- **US5 (P3)**: needs the slot and add-to-cart modes from US1.

### Within Each Task

Code and its tests are written together and pass before the commit; pure helpers before the
actions that use them; actions before the components that call them; e2e last in each story.

### Parallel Opportunities

- Setup: T001 and T003 together; T002 alone (changes the e2e run).
- Foundational: T004, T005, T007, T008, T009 together (different files); then T006; then T010.
- US2: T021 alongside T017–T020.
- US3: T026 alongside T029.
- US4: T031 and T032 together, and alongside T033.

---

## Parallel Example: Foundational

```bash
Task: "T004 Add the 003 API types and error messages in src/lib/api/types.ts, error-messages.ts"
Task: "T005 Add the accessToken override in src/lib/api/client.ts"
Task: "T007 Add line-status.ts and cart-view.ts in src/lib/cart/"
Task: "T008 Add guest-lines.ts in src/lib/cart/"
Task: "T009 Extend decideRoute in src/lib/auth/route-rules.ts"
```

## Parallel Example: User Story 4

```bash
Task: "T031 Add /account/orders in src/app/account/orders/page.tsx"
Task: "T032 Link the orders from src/app/account/page.tsx"
Task: "T033 Add cancelOrderAction in src/lib/orders/actions.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 Setup → Phase 2 Foundational.
2. Phase 3 (US1): a visitor can fill and view a guest cart.
3. **Stop and validate**: T016 and quickstart rows 1–3.

### Incremental Delivery

1. US1 → guest cart (MVP).
2. US2 → server cart and merge on login (quickstart row 4).
3. US3 → checkout and confirmation (rows 5–7, 11).
4. US4 → orders and cancel (rows 8–9).
5. US5 → admin check (row 10); Polish → coverage, full e2e, row 12.

Each step keeps all earlier tests green (one task per commit).

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks.
- One task per commit, `#F006-T0xx`; tests pass at every commit.
- Update 005 tests in the same task that changes their behaviour.
- Stop and ask if a task seems to need a new package, a backend change, or anything outside
  `frontend/` and `specs/006-*`.
