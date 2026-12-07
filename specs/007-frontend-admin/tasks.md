---

description: "Task list for 007-frontend-admin: Dashboard, Catalog Management & Orders"
---

# Tasks: Frontend Admin — Dashboard, Catalog Management & Orders

**Input**: Design documents from `/specs/007-frontend-admin/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/routes.md](contracts/routes.md),
[contracts/server-actions.md](contracts/server-actions.md), [contracts/upload.md](contracts/upload.md),
[quickstart.md](quickstart.md)

**Tests**: Required (spec FR-036, FR-037; developer's rules; constitution frontend coverage: 80%
lines and branches on changed code, excluding `src/components/ui/**`, config files and type-only
files). As in 005/006, **each task includes its own tests** (Vitest under `frontend/tests/`
mirroring `src/`, MSW for the API; Route Handler tests in the node environment). Playwright specs
are separate tasks at the end of each story. A task that changes 005/006 behaviour updates the
affected tests in the same task.

**Work items**: each task ID is the work item, written `#F007-<task>` (e.g.
`feat #F007-T008 add the slug preview`). Exactly one task per commit, committed only after reading a
green run (tests, typecheck, lint). Commits outside this list use `#F007`. The PR into `develop`
includes `Closes #11` (last feature of issue #11). `tasks.md` `[X]` marks are committed once at the
end (`docs #F007 ...`).

**Process**: phases follow the user stories in the order the developer set (setup and layout →
dashboard → products and variants → images → categories → orders → polish). **Stop and report after
each phase.**

**Explain in the report** (critical areas): T020 (stock conflict flow), T023 (upload Route Handler)
and T031 (order status changes) need a short explanation of the implementation alongside their tests.

**Rules for every task**: Node 24; no new npm package (plan.md Technical Context); Server
Components by default, `'use client'` only for interactive parts; modules under `src/lib/api/**`
start with `import 'server-only'`; Server Action modules start with `'use server'` and export only
async functions; pure modules (`lib/admin/*.ts` helpers, schemas, list queries) import nothing
server-only; every Server Action validates its input with the same zod schema as its form; no
client-side fetch to the API; no logging of customer data or upload contents (FR-004); nothing
under `backend/` changes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US5)
- Paths are relative to `frontend/` unless they start with `specs/` or `backend/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Two generated UI components and the e2e helpers the admin specs share

- [X] T001 [P] Add the shadcn `textarea` and `table` components into `src/components/ui/textarea.tsx` and `src/components/ui/table.tsx` from the registry source (`npx shadcn@4.23.1 view textarea table`), rewriting imports to `@/lib/utils` / `@/components/ui/*` as 006 did for `alert-dialog` (research R12); confirm `package.json` and `package-lock.json` are unchanged; run lint and typecheck
- [X] T002 [P] Extend `e2e/fixtures.ts` for the admin specs (research R14): `uniqueName(area)` (`E2E <area> <timestamp>-<random>`); in-memory test files `pngFile(name)` (1×1 PNG from a base64 constant), `fakeJpgFile()` (text bytes named `.jpg`, MIME `image/jpeg`), `oversizeImageFile()` (5,242,881 bytes named `.png`); and on `AdminApi`: `dashboard(fromUtc, toUtc)`, `variantStock(productId, variantId)`, `setProductActive(productId, active)`, `deleteCategory(categoryId)`, `changeOrderStatus(orderId, status)`, plus a Node-side `placeOrderAsNewCustomer(variants)` that registers a customer through `POST /api/auth/register`, adds the variants to the cart and checks out, returning `{ orderId, orderNumber }` (a standalone `request.newContext`, never the browser). **Catalog isolation** (analysis I1; research R14): an auto-used `catalogCleanup` fixture for the admin specs that records every product a test activates (`trackActivated(productId)`) and every category it creates (`trackCategory(categoryId)`), and in its teardown — which runs even when the test fails — deactivates those products and deletes those categories through the admin API from Node, so `browse.spec` (005) always sees the seeded 18 products and the seeded menu. Rules it documents: test products are created only in existing seeded child categories and end inactive; test categories never get products (products can't be deleted, so a category with products could never be removed). **One worker**: `playwright.config.ts` already runs `workers: 1`, `fullyParallel: false` (specs run one after another, so an admin spec never runs while another spec counts the catalog); add a comment there saying the admin specs depend on it, and make the cleanup fixture fail at once if `testInfo.config.workers !== 1` (guards a CLI `--workers` override). Existing helpers and the network guard unchanged; `e2e/smoke.spec.ts` still passes

**Checkpoint**: lint, typecheck, test pass; 005/006 e2e still pass

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Admin API types and calls, the multipart client option, shared pure helpers and the
admin layout

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 [P] Add the 004 admin API types to `src/lib/api/admin/types.ts` exactly as data-model.md "API types (004)" — including the nullable, token and enum fields `AdminProductListItem.mainImageUrl`, `AdminImage.colorId`, `AdminImage.colorName`, `AdminCategory.parentId`, `AdminOrderDetails.notes`, `AdminVariant.version`, `AdminOrderSummary.status`, `AdminOrderDetails.status`, `AdminOrderDetails.allowedNextStatuses`, `DashboardStats.ordersByStatus`, the sort type `AdminProductSort`, and the error-detail types `ProductNotReadyDetails`, `StockChangedDetails`, `InvalidStatusTransitionDetails` — and add the 004 codes to `src/lib/api/error-messages.ts` per contracts/server-actions.md "Error map additions"; update `tests/lib/api/error-messages.test.ts`
- [X] T004 [P] Add the optional `formData?: FormData` body to `ApiRequest` in `src/lib/api/client.ts` (sent as-is, no JSON content type, so `fetch` sets the multipart boundary; `body` and `formData` are exclusive) — research R4. Tests in `tests/lib/api/client.test.ts`: multipart request reaches MSW with its file and fields and a `multipart/form-data; boundary=` content type; JSON callers unchanged
- [X] T005 Add server-only admin API modules `src/lib/api/admin/lookups.ts`, `products.ts` (list with query, get → null on `productNotFound`, create, update, setStatus), `variants.ts` (add, updateStock, delete), `images.ts` (upload with `formData`, update, delete), `categories.ts` (create, rename, delete), `orders.ts` (list with query, get → null on `orderNotFound`, changeStatus), `dashboard.ts` (from/to UTC) per specs/004-backend-admin/contracts/api.md, all `auth: true`; add a stateful admin fake `tests/msw/admin.ts` (lookups, products with variants (versions) and images, categories, orders with allowed transitions, dashboard; per-test state reset in `tests/setup.ts`) and fixtures `tests/fixtures/admin.ts`; tests `tests/lib/api/admin/*.test.ts` (paths, methods, query strings, bodies, Bearer, null on 404 codes, other errors rethrown)
- [X] T006 [P] Add pure shared helpers: `src/lib/admin/action-result.ts` (`AdminActionResult` per data-model.md "Action result"; `toFailure(error, table)` mapping an `ApiError` through a per-action code→message table, `friendlyMessage` fallback, and API field errors onto given form field names) and `src/lib/admin/id.ts` (`parseId` for data-model.md "URL state" `id`). Tests: every branch of `toFailure` (table hit, fallback, field errors kept only for known fields), `parseId` accepts/refuses
- [X] T007 [P] Add `src/lib/admin/cairo-dates.ts` (research R2): `cairoToday()`, `addDays(date, n)`, `cairoDayStartUtc(date)`, `cairoRangeToUtc(from, to)` (`to` exclusive = day after), `isCairoDate(value)`, `formatCairoDay(utc)`; `Intl` only. Tests: winter (UTC+2) and summer (UTC+3) examples from data-model.md "Date conversion", both 2026 DST change days, month and year ends, invalid dates (`2026-02-30`, `abc`)
- [X] T008 [P] Add `src/lib/admin/slugify.ts` mirroring backend `SlugRules.FromName` and `ForChildCategory` (research R10): `slugify(name)`, `childCategorySlug(parentSlug, name)`, `isSlug(value)` (slug form, ≤ 200), `RESERVED_PRODUCT_SLUGS`. Tests: `Test Hoodie` → `test-hoodie`, `Hoodies` under `men` → `men-hoodies`, accents (`Café Crème` → `cafe-creme`), runs of spaces/dashes/symbols, leading/trailing symbols, digits, `!!!` → empty, child with empty name → empty, `isSlug` cases
- [X] T009 Add the admin layout (research R13, contracts/routes.md "layout"): `src/app/admin/layout.tsx` (session check: none → `/login?returnUrl=/admin`, customer → `/not-allowed`; heading "Admin area"; nav; the account menu of FR-002 is the 005 site header's, which stays above the admin layout — no second menu), `src/components/admin/admin-nav.tsx` (client, `usePathname` for `aria-current`; Dashboard, Products, Categories, Orders, View store), `src/components/admin/pagination.tsx` (previous/next links keeping the other query parameters, "Page n of m") and `src/components/admin/notice.tsx` (`role="status"` / `role="alert"` message). Tests `tests/app/admin-layout.test.tsx`, `tests/components/admin/admin-nav.test.tsx`, `pagination.test.tsx`, `notice.test.tsx`; 005 `tests/app/admin-page.test.tsx` keeps passing until T012 replaces the page

**Checkpoint**: foundation ready; user stories can start

---

## Phase 3: User Story 1 - Admin sees how the store is doing (Priority: P1) 🎯 MVP

**Goal**: the dashboard for a chosen Cairo date range, inside the admin layout.

**Independent Test**: log in as the admin, compare the dashboard with the API's for the same range,
change the range, follow a low-stock link (spec US1).

- [X] T010 [US1] Add `src/lib/admin/dashboard/range.ts`: parse data-model.md "Form models" `Dashboard range.from`, `Dashboard range.to` from the URL (each falls back alone; default last 30 Cairo days, today included — data-model.md "URL state" `/admin`), validate `from ≤ to` and the converted UTC span ≤ 366 days (research R2), and return the UTC range for the API or a form message. Tests: defaults, each invalid value alone, reversed, 366 vs 367 days, across a DST change
- [X] T011 [US1] Add `src/components/admin/date-range-form.tsx` (client; GET form with two `<input type="date">`, browser checks with the same rules, messages on the fields) and the dashboard components `src/components/admin/dashboard/stats-cards.tsx` (revenue in EGP, total orders, five status counts linking to `/admin/orders?status=…`), `best-sellers.tsx` (link to `/admin/products/<productId>`), `low-stock-list.tsx` (link to `/admin/products?search=<sku>` — spec Assumptions). Tests under `tests/components/admin/` (zeros shown, links, empty lists, range form messages)
- [X] T012 [US1] Replace the placeholder `src/app/admin/page.tsx` with the dashboard: parse the range (T010), call `getDashboard` (401 → session ended), show a form message instead of calling the API for an invalid range, render T011's components with the 005 money/date helpers. Rewrite `tests/app/admin-page.test.tsx` (default range sent to the API as UTC, figures, invalid range → no API call, 401 redirect, visitor/customer handled by the layout)
- [X] T013 [US1] E2E `e2e/admin-dashboard.spec.ts`: AC 1 (admin lands on `/admin`; then open `/admin?from=<fixed date>&to=<fixed date>`, compute that range's UTC bounds in the test itself with `Intl` (`Africa/Cairo` midnight of `from` and of the day after `to` — Playwright does not resolve the app's `@/` imports), call `adminApi().dashboard(...)` in the same test right after reading the page, and compare revenue, total orders and the five status counts), changing the range updates the address and figures, a reversed range shows the message, a low-stock link reaches the product list showing that product; AC 2 (customer on `/admin/products` → 403 "not allowed"; visitor on `/admin/orders` → login → back); AC 11 (EGP and Cairo-format date on the page); network guard active

**Checkpoint**: US1 works (MVP); stop and report

---

## Phase 4: User Story 2 - Admin manages products, variants and stock (Priority: P1)

**Goal**: product list, create, edit, activate/deactivate, variants and concurrency-safe stock.

**Independent Test**: create a product, add variants, edit stock while a customer buys, delete
variants, toggle status (spec US2).

- [X] T014 [P] [US2] Add `src/lib/admin/products/list-query.ts`: parse data-model.md "URL state" `/admin/products` (`search`, `categoryId`, `active`, `featured`, `lowStock`, `sort`, `page`), each falling back alone (research R11), and serialize links keeping the others. Tests per parameter
- [X] T015 [US2] Add `src/app/admin/products/page.tsx` (`getAdminProducts`, lookups for the category filter, 401 → session ended), `src/components/admin/products/product-filters.tsx` (GET form) and `product-table.tsx` (image via `next/image`, name → edit, category, EGP price, Active/Inactive and Featured badges, variant count, total stock, "Low stock" marker; stacked on phones) with the admin pagination and empty state; "New product" link. Tests `tests/app/admin-products-page.test.tsx`, component tests
- [X] T016 [US2] Add `src/lib/admin/products/schema.ts` for data-model.md "Form models" `Product.name`, `Product.slug`, `Product.description`, `Product.price`, `Product.categoryId`, `Product.isFeatured` (create and edit variants of the schema per research R1: create empty slug → `null`; edit empty slug → `null` = kept; name must slugify to non-empty; `filters` refused) and `src/lib/admin/products/actions.ts` (`createProductAction` → redirect to the edit page, `updateProductAction`, `setProductStatusAction` with `missing` from `productNotReady` and the deactivation notice) per contracts/server-actions.md "Products". Tests: schema bounds (price 2 decimals, 1,000,000, 0), every row of the table, 401
- [X] T017 [US2] Add `src/components/admin/products/product-form.tsx` (client; react-hook-form + T016 schema; child categories only, grouped by parent; create shows the slug preview from `slugify`, edit starts with the current slug and says "The current slug is kept" when cleared; field errors from the action) and `src/app/admin/products/new/page.tsx`. Tests: preview, child-only options, browser validation, server field errors on `slug` (`slugAlreadyExists`, `filters`), values kept on failure
- [X] T018 [US2] Add `src/app/admin/products/[id]/page.tsx` (`parseId` → 404; `getAdminProduct` null → 404; lookups; 401 → session ended) with the details form in edit mode and `src/components/admin/products/status-panel.tsx` (client; Activate / Deactivate with an `AlertDialog` explaining the product disappears from the store; `missing` → "Add at least one variant and one image" naming what is missing). Tests `tests/app/admin-product-page.test.tsx`, `tests/components/admin/products/status-panel.test.tsx`
- [X] T019 [US2] Add `src/lib/admin/variants/schema.ts` for data-model.md "Form models" `New variant.colorId`, `New variant.sizeId`, `New variant.stock`, `Stock edit.variantId`, `Stock edit.stock`, `Stock edit.version`, and `src/lib/admin/variants/actions.ts` (`addVariantAction`, `updateStockAction` returning `conflict` from `stockChanged` details, `deleteVariantAction` reading the product before and after for the deactivation notice) per contracts/server-actions.md "Variants" and research R7, R8. Tests: each row, conflict values, notice only when active → inactive
- [X] T020 [US2] Add `src/components/admin/variants/variants-table.tsx`, `stock-editor.tsx` (client; edit → save with the loaded version; on `conflict` show "Stock changed to X since you opened this page" with **Apply N anyway** (same action, new version) and **Keep X**; repeats on a further conflict; never retries by itself — research R8, SC-003), `add-variant-form.tsx` (colors and sizes from lookups) and `delete-variant-button.tsx` (`AlertDialog`; `variantInUse` message; deactivation notice), and render them on the edit page. Explain the conflict flow in the report. Tests: both choices, a second conflict, no automatic retry, add/duplicate, delete outcomes
- [X] T021 [US2] E2E `e2e/admin-products.spec.ts` (uses T002's `catalogCleanup`; test products go only into seeded child categories and are left inactive): AC 3 (list shows active and inactive — the test's newly created product is the inactive row; search `MTS-001-BLK-M` → Classic Cotton T-Shirt only; Low stock filter → every row marked "Low stock"); AC 4 first half (create in Men → T-Shirts with a unique name → edit page, Inactive; Activate → variants and images are missing); slug errors (an existing slug, `filters`); AC 6 (on seeded, active Slim Fit Chinos Navy/L — no other spec reads it: open the product's edit page and start editing that variant's stock, buy 1 through `placeOrderAsNewCustomer` from Node, then save → "Stock changed to X…", **Apply N anyway** → saved; `adminApi().variantStock` equals N); AC 7 (Classic Cotton T-Shirt Black/L → can't be deleted; a fresh variant of the test product → removed); network guard active

**Checkpoint**: US2 works; stop and report

---

## Phase 5: User Story 3 - Admin manages product images (Priority: P2)

**Goal**: upload through the store's checked route, main image, display order, delete.

**Independent Test**: upload valid and invalid files, change main and order, delete images (US3).

- [X] T022 [P] [US3] Add pure upload checks `src/lib/admin/images/upload.ts` for data-model.md "Form models" `Image upload.file`, `Image upload.colorId`, `Image upload.isMain` (constants `MAX_IMAGE_BYTES = 5_242_880`, `MAX_UPLOAD_BYTES = MAX_IMAGE_BYTES + 65_536`, allowed MIME types and extensions; `checkImageFile(file)` for the browser — type, extension and size; `parseUploadFields(formData)` for the server — one file, size, MIME, `colorId`, `isMain`). Tests: each type/extension, 0 B, exactly 5 MiB, 5 MiB + 1, two files, bad `colorId`/`isMain`
- [X] T023 [US3] Add the upload Route Handler `src/app/admin/products/[id]/images/upload/route.ts` per contracts/upload.md (research R5): Origin check; `parseId`; **refuse a missing `Content-Length` (411)**; refuse a declared length above `MAX_UPLOAD_BYTES` (413) before reading; **read the body stream counting bytes and stop with 413 as soon as the count passes `MAX_UPLOAD_BYTES`; when the stream ends require count = `Content-Length` (400 "could not be read") — so a body cut off by the proxy's 10 MB buffer, or a lying length, is never forwarded**; parse the counted bytes as form data; `parseUploadFields`; forward with `uploadImage` (005 client, `formData`); map `invalidImage`, `colorId` field error, `imageConflict`, `productNotFound`, 401 → `sessionEnded`, others → generic; `revalidatePath('/', 'layout')` on success; JSON responses only; no logging of file name, size or bytes. Explain the checks in the report. Tests `tests/app/admin-image-upload-route.test.ts` (node env): wrong/missing Origin, bad id, **no `Content-Length`**, declared length too large, **stream longer than the limit with a small declared length (stopped while reading, no API call)**, **stream shorter than the declared length (truncated → refused, no API call)**, two files, wrong MIME, success (multipart reaches MSW with file, `colorId`, `isMain`), `invalidImage`, `colorId` error, `imageConflict`, 404, 401 → `sessionEnded`, a spy on `console` showing nothing is logged
- [X] T024 [P] [US3] Add `src/lib/admin/images/schema.ts` for data-model.md "Form models" `Image update.isMain`, `Image update.displayOrder` and `src/lib/admin/images/actions.ts` (`updateImageAction`, `deleteImageAction` with the before/after deactivation notice) per contracts/server-actions.md "Images". Tests: each row, notice only when active → inactive
- [X] T025 [US3] Add `src/components/admin/images/image-grid.tsx` (grouped by color and "No color"; main badge; display order), `image-card.tsx` (client; Make main, display-order input, delete with `AlertDialog`; notices) and `image-upload-form.tsx` (client; file, color select limited to the product's variant colors, "Make main"; `checkImageFile` before sending; `fetch` to the upload route; **a redirected response (`response.redirected`) or a response that is not `application/json` — the proxy's login redirect or the HTML "not allowed" page — and `{ sessionEnded: true }` navigate to `/auth/session-ended?returnUrl=/admin/products/<id>`, never parsing it or showing a parse error** (contracts/upload.md "Browser side"); field errors; success → reset + `router.refresh()`), and render them on the edit page. Tests: grouping, actions, browser refusals send nothing, success refresh, field errors, **redirected HTML response → session-ended navigation and no error text**, **200 `text/html` response → same**, network failure → generic message
- [X] T026 [US3] E2E `e2e/admin-images.spec.ts` (uses T002's `catalogCleanup`: every product the spec activates is tracked and deactivated in teardown, even on failure): AC 4 second half (on a new product in Men → T-Shirts: add Black/M stock 10, upload a PNG, Activate → succeeds; the product appears on `/products` and its image renders through `/_next/image`); AC 5 (text file named `.jpg` → friendly error; 5 MiB + 1 B file → friendly error; image grid unchanged); AC 8 (two images of a color: make the second main and change the order → the store's product page shows the new main; delete images down to none on the active product → "the product was deactivated"); network guard active

**Checkpoint**: US2 + US3 complete the catalog; stop and report

---

## Phase 6: User Story 4 - Admin organizes categories (Priority: P2)

**Goal**: the category tree with create, rename and delete.

**Independent Test**: create, rename and delete categories; check the store's menu (US4).

- [X] T027 [P] [US4] Add `src/lib/admin/categories/schema.ts` for data-model.md "Form models" `Category create.name`, `Category create.parentId`, `Category rename.name` (name must slugify to non-empty) and `src/lib/admin/categories/actions.ts` (`createCategoryAction`, `renameCategoryAction`, `deleteCategoryAction`) per contracts/server-actions.md "Categories". Tests: each row, field errors, 401
- [X] T028 [US4] Add `src/app/admin/categories/page.tsx` (lookups tree) with `src/components/admin/categories/category-tree.tsx` (names and slugs), `category-form.tsx` (client; parent select: "None" + top-level categories only; slug preview with `slugify` / `childCategorySlug`), `rename-category.tsx` (client; "The slug stays …" note) and `delete-category-button.tsx` (`AlertDialog`; `categoryInUse` message). Tests: tree, parent options never include children, preview `men-hoodies`, rename note, delete outcomes
- [X] T029 [US4] E2E `e2e/admin-categories.spec.ts` (uses T002's `catalogCleanup`: every category the spec creates is tracked and deleted in teardown, even on failure; test categories never get products, so they can always be deleted): AC 9 (create "Hoodies" under Men → slug `men-hoodies` previewed and saved — the database is fresh every run, so the name cannot collide; the parent list holds only Men, Women, Shoes and None; deleting Men → "still has products or subcategories"; rename keeps the slug; deleting the new unused category removes it from the tree and the store's category menu); network guard active

**Checkpoint**: US4 works; stop and report

---

## Phase 7: User Story 5 - Admin moves orders through their statuses (Priority: P1)

**Goal**: the order list and details with status changes.

**Independent Test**: place orders as new customers, move them through every status, cancel one,
check stock (US5).

- [X] T030 [P] [US5] Add `src/lib/admin/orders/list-query.ts` for data-model.md "Form models" `Order filters.status`, `Order filters.search`, `Order filters.from`, `Order filters.to` and "URL state" `/admin/orders` (each falls back alone; reversed dates dropped with a message; Cairo range → UTC via T007) and `src/lib/admin/orders/status-actions.ts` (the "Order status actions" table: button label and confirmation per allowed next status). Tests per parameter and per status
- [X] T031 [US5] Add `src/lib/admin/orders/actions.ts` (`changeOrderStatusAction`) per contracts/server-actions.md "Orders" (research R9): zod `orderId` and `status` (one of the five); `invalidStatusTransition` → revalidate + message; `orderConflict` → "Please try again."; `orderNotFound`; 401. Explain the status handling in the report. Tests: each transition succeeds, each error row, invalid input → no API call
- [X] T032 [US5] Add `src/app/admin/orders/page.tsx` (`getAdminOrders`, 401 → session ended) with `src/components/admin/orders/order-filters.tsx` (GET form: status, search, from, to) and `order-table.tsx` (number → details, Cairo date, customer name and email, 006 `OrderStatusBadge`, items, EGP total; stacked on phones), pagination and empty state. Tests `tests/app/admin-orders-page.test.tsx` (filters to API query with UTC range, fallbacks, reversed range message), component tests
- [X] T033 [US5] Add `src/app/admin/orders/[id]/page.tsx` (`parseId` → 404; `getAdminOrder` null → 404; 401) with `src/components/admin/orders/admin-order-details.tsx` (customer name, email, phone; shipping; notes; snapshot items; subtotal, shipping fee, total; status and Cairo dates) and `status-buttons.tsx` (client; one button per `allowedNextStatuses` entry via T030's table; Cancel through an `AlertDialog` "The items go back to stock."; messages; none for Delivered/Cancelled). Tests: buttons per status (Pending, Confirmed, Shipped, Delivered, Cancelled), cancel confirm/keep, error messages, 404s
- [X] T034 [US5] E2E `e2e/admin-orders.spec.ts` (orders placed from Node by `placeOrderAsNewCustomer` on variants no other spec reads, e.g. Classic Denim Jeans Blue/M): AC 10 (the new order is in `/admin/orders` newest first, filterable by its number and status; Confirm → Ship → Deliver through the buttons; Delivered offers none; a second order: Confirm, then Cancel after confirming → Cancelled and the variant's stock on the product's admin page is back to its value before the order); AC 11 (Cairo date, EGP); a stale status (open a Pending order's page, confirm it from Node with `adminApi().changeOrderStatus`, then press Confirm in the page) → message and the current status with its actions; network guard active

**Checkpoint**: all user stories work; stop and report

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: coverage, the full regression run, the quickstart check and a security review

- [X] T035 Run `npm run test:coverage` and add tests where changed `src/**` files are below 80% lines or branches (no meaningless tests; if 80% cannot be reached, stop and ask); run `npm run lint`, `npm run typecheck`, `npm run build` and the full `npm run test:e2e` (005, 006 and 007 specs on a fresh database — AC 12, AC 13); walk through specs/007-frontend-admin/quickstart.md "Validate" and record any deviation; confirm `git diff --stat develop` touches nothing under `backend/`
- [X] T036 Security review of the admin feature (`src/app/admin/**`, `src/lib/admin/**`, `src/lib/api/admin/**`, `src/components/admin/**`, the client change): every action validates input and relies on the API for authorization; the upload route's origin, length and counted-read checks; no token or customer data in client props beyond what the page shows, no logging of customer data or files; no `dangerouslySetInnerHTML`; error messages never echo raw API text. Record findings in the report; fix any real issue in its own commit (`fix #F007-T036 …`) with a test

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after Setup; blocks all stories. T005 needs T003, T004; T009 needs T001.
- **US1 (Phase 3)**: after Phase 2. T010 needs T007; T012 needs T010, T011; T013 last.
- **US2 (Phase 4)**: after Phase 2. T016 needs T008; T017 needs T016; T018 needs T016, T017; T019 → T020; T021 last.
- **US3 (Phase 5)**: needs US2's edit page (T018). T022 → T023, T025; T024 → T025; T026 last.
- **US4 (Phase 6)**: after Phase 2 (uses T008). T027 → T028; T029 last.
- **US5 (Phase 7)**: after Phase 2 (uses T007, the 006 status badge). T030 → T032, T033; T031 → T033; T034 last.
- **Polish (Phase 8)**: after all stories.

### User Story Dependencies

- **US1 (P1)**: independent after Phase 2.
- **US2 (P1)**: independent after Phase 2.
- **US3 (P2)**: builds on US2's edit page; completes AC 4.
- **US4 (P2)**: independent after Phase 2.
- **US5 (P1)**: independent after Phase 2 (orders are placed from Node).

### Within Each Task

Code and its tests are written together and pass before the commit; pure helpers before actions;
actions before the components that call them; e2e last in each story.

### Parallel Opportunities

- Setup: T001 and T002.
- Foundational: T003, T004, T006, T007, T008 together; then T005; T009 after T001.
- US2: T014 alongside T016.
- US3: T022 and T024 together.
- US4: T027 can start any time after Phase 2.
- US5: T030 alongside T031.

---

## Parallel Example: Foundational

```bash
Task: "T003 Add the admin API types in src/lib/api/admin/types.ts"
Task: "T004 Add the formData option in src/lib/api/client.ts"
Task: "T006 Add action-result.ts and id.ts in src/lib/admin/"
Task: "T007 Add cairo-dates.ts in src/lib/admin/"
Task: "T008 Add slugify.ts in src/lib/admin/"
```

## Parallel Example: User Story 3

```bash
Task: "T022 Add the upload checks in src/lib/admin/images/upload.ts"
Task: "T024 Add the image schema and actions in src/lib/admin/images/"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 Setup → Phase 2 Foundational.
2. Phase 3 (US1): the admin layout and dashboard.
3. **Stop and validate**: T013 and quickstart rows 1, 2, 11.

### Incremental Delivery (developer's order; stop and report after each phase)

1. US1 → dashboard (MVP).
2. US2 → products, variants, stock (rows 3, 4 first half, 6, 7).
3. US3 → images (rows 4, 5, 8).
4. US4 → categories (row 9).
5. US5 → orders (row 10).
6. Polish → coverage, full e2e (rows 12, 13), security review.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks.
- One task per commit, `#F007-T0xx`; commit only after reading a green run.
- Update 005/006 tests in the same task that changes their behaviour.
- Stop and ask if a task seems to need a new package, a backend change, or anything outside
  `frontend/` and `specs/007-*`.
