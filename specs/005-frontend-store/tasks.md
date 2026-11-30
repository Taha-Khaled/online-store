---

description: "Task list for 005-frontend-store: App, BFF Authentication & Public Catalog"
---

# Tasks: Frontend Store — App, BFF Authentication & Public Catalog

**Input**: Design documents from `/specs/005-frontend-store/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/session.md](contracts/session.md),
[contracts/routes.md](contracts/routes.md), [quickstart.md](quickstart.md)

**Tests**: Required (spec FR-033–FR-035; developer's rules; constitution 1.8.x frontend coverage:
80% lines and branches on changed code, excluding `src/components/ui/**`, config files and type-only
files). Unlike 004, **each task includes its own tests** (Vitest, under `frontend/tests/` mirroring
`src/`), so every commit has passing, covering tests. Playwright specs are separate tasks at the end
of each story.

**Work items**: each task ID is the work item, written `#F005-<task>`
(e.g. `feat #F005-T014 add product list query`). Exactly one task per commit; a task with no code
change produces no commit. Commits outside this list use `#F005`. The PR into `develop` includes
`Refs #11` (constitution 1.8.1). `tasks.md` `[X]` marks are committed once at the end
(`docs #F005 ...`).

**Critical area** (single renewal, FR-008): T037 and T038 need an explanation of the implementation
in the report, alongside their tests.

**Rules for every task**: Node 24; only packages pinned in research R13; Server Components by
default, `'use client'` only for interactive parts; modules under `src/lib/api/**`,
`src/lib/auth/**` (except the pure `return-url.ts`, `route-rules.ts`, `jwt.ts`, `cookie-names.ts`; and `src/lib/api/error-messages.ts`, which client error pages import) and
`src/lib/config.ts` start with `import 'server-only'`; no client-side fetch to the API; no
`NEXT_PUBLIC_` variables; nothing under `backend/` changes. Before each commit: `npm run lint`,
`npm run typecheck` and `npm run test` pass in `frontend/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US5)
- Paths are relative to `frontend/` unless they start with `specs/` or `backend/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The Next.js app, UI kit, and both test runners

- [X] T001 Scaffold the app in `frontend/`: `package.json` with every version from research R13 pinned exactly (no `^`/`~`), `"engines": { "node": ">=24" }`, scripts `dev`, `build`, `start`, `lint` (`eslint .`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:coverage`, `test:e2e` (`playwright test`); `.nvmrc` (`24`); `tsconfig.json` (`strict: true`, `@/*` → `src/*`); `next.config.ts` (`images.remotePatterns: [new URL(`${IMAGES_BASE_URL}/images/**`)]`, `dangerouslyAllowLocalIP` true only for a `localhost`/`127.0.0.1` host — research R9; reads `process.env` directly, no `server-only` import); `postcss.config.mjs` (`@tailwindcss/postcss`); `eslint.config.mjs` (`eslint-config-next` core-web-vitals + typescript); `src/app/globals.css` (Tailwind 4 + `tw-animate-css`); `.gitignore` (`node_modules`, `.next`, `.env*.local`, `coverage`, `test-results`, `playwright-report`); `.env.example` (contracts/session.md Configuration); a minimal `src/app/layout.tsx` and `src/app/page.tsx` so `npm run build` succeeds. Run `npm install` to create `package-lock.json`; verify `lint`, `typecheck`, `build`
- [X] T002 Initialize shadcn/ui with `npx shadcn@4.23.1 init` (`components.json`, `src/lib/utils.ts` `cn`, CSS variables in `globals.css`) and add `button`, `input`, `label`, `sheet`, `dropdown-menu`, `checkbox`, `select`, `radio-group`, `badge` into `src/components/ui/`; confirm `package.json` gained only R13 packages, pinned exactly
- [X] T003 Set up Vitest: `vitest.config.ts` (jsdom default, `resolve.tsconfigPaths`, setup file, v8 coverage over `src/**` with thresholds 80 lines / 80 branches and excludes `src/components/ui/**`, `**/*.config.*`, `src/lib/api/types.ts` — research R14; if TSX or aliases fail without `@vitejs/plugin-react`, stop and ask); `tests/setup.ts` (jest-dom matchers, MSW server listen/reset/close, `onUnhandledRequest: 'error'`); `tests/msw/server.ts`; `tests/msw/handlers.ts` (default handlers for the 9 endpoints of plan.md Scale/Scope at `http://api.test`, per specs/002-backend-core/contracts/api.md, with a call counter per route); `tests/fixtures/catalog.ts` (categories Men/Women/Shoes with children; 18 product summaries; `classic-cotton-t-shirt` details with 3 colors, White/L not in stock, Black/M `maxQuantity` 1; filter options); `tests/fixtures/auth.ts` (customer and admin `AuthResponse`s with configurable expiries and unsigned JWTs carrying `exp`); `tests/helpers/cookie-jar.ts` (in-memory `get/set/delete/getAll` used to mock `next/headers` `cookies()`); `tests/helpers/env.ts` (`API_BASE_URL`/`IMAGES_BASE_URL` = `http://api.test`); first test `tests/lib/utils.test.ts` for `cn`
- [X] T004 Set up Playwright: `playwright.config.ts` (Chromium only; `baseURL` `http://localhost:3000`; `webServer` [1] `dotnet run --project ../backend/src/Store.API --launch-profile http` with `ConnectionStrings__Store` = `E2E_SQL_CONNECTION`, `Seed__AdminPassword` = `E2E_ADMIN_PASSWORD`, `Seed__CustomerPassword` = `E2E_CUSTOMER_PASSWORD`, waiting on `http://localhost:5103/api/categories`, `reuseExistingServer: false` so an API already running on 5103 (possibly against `OnlineStore`) fails the run instead of being reused, [2] `npm run build && npm run start` with `API_BASE_URL`/`IMAGES_BASE_URL` = `http://localhost:5103`; fail fast with a clear message when an `E2E_*` variable is missing; refuse a connection string whose database is `OnlineStore` — quickstart.md); `e2e/fixtures.ts` (extended `test` that records every browser request and, after each test, asserts none has origin `http://localhost:5103` — AC14; `loginAs(page, 'customer' | 'admin')` helper); `e2e/smoke.spec.ts` (home returns 200)

**Checkpoint**: `lint`, `typecheck`, `test`, `build` and `test:e2e` (smoke) pass

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Configuration, API client, formatting, cookies/session and the shared layout

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T005 [P] Create `src/lib/config.ts` (`server-only`): reads and validates `API_BASE_URL` and `IMAGES_BASE_URL` (absolute http/https URL, trailing `/` trimmed), throwing an error naming the variable when missing or invalid (contracts/session.md Configuration); tests in `tests/lib/config.test.ts`
- [X] T006 [P] Create the type-only `src/lib/api/types.ts` with every type in data-model.md "API types" (`AuthUser`, `AuthResponse`, `CategoryNode`, `ColorSwatch`, `ProductSummary`, `PagedResult<T>`, `ProductDetails`, `ProductColor`, `ProductVariant`, `FilterOptions`, `ApiErrorBody`), including `AuthUser.role` as the union `'Customer' | 'Admin'`, `ProductSummary.mainImageUrl` as `string | null`, `ProductVariant.maxQuantity` (0–5), `FilterOptions.minPrice` and `FilterOptions.maxPrice` as `number | null`, and `ApiErrorBody.errors` and `ApiErrorBody.details` as optional (data-model.md API types)
- [X] T007 Create the API client per research R5: `src/lib/api/errors.ts` (`ApiError` with `status`, `code`, `message`, `fieldErrors` (first message per field), `details`; codes `unexpected` and `networkError`), `src/lib/api/error-messages.ts` (`friendlyMessage(code)` for every 002 code used by the store plus a generic fallback; never exposes `message` of a 5xx), `src/lib/api/client.ts` (`apiFetch<T>(path, { method, query, body, auth })`: base URL from `config`, repeated keys for array query values, `cache: 'no-store'`, JSON body, `Authorization: Bearer` from the `store_at` cookie when `auth: true`, 204 → `undefined`); tests in `tests/lib/api/client.test.ts` and `tests/lib/api/error-messages.test.ts` (success, arrays, bearer present/absent, error shape with field errors, non-JSON error body, network failure)
- [X] T008 Create `src/lib/api/catalog.ts` (`getCategories`, `getProducts(query)`, `getProduct(slug)` → `null` on 404 `productNotFound`, `getFilterOptions(category?)`; `categoryNotFound` re-thrown as `ApiError`) and `src/lib/api/auth.ts` (`login`, `register`, `refresh`, `logout`, `me`) on top of `apiFetch`; tests in `tests/lib/api/catalog.test.ts` and `tests/lib/api/auth.test.ts` against the MSW handlers
- [X] T009 [P] Create `src/lib/format/money.ts` (`formatMoney`, EGP) and `src/lib/format/date.ts` (`formatCairoDate`, `Africa/Cairo`) per research R12; tests in `tests/lib/format/money.test.ts` and `tests/lib/format/date.test.ts` pinning exact strings (350 → EGP 350.00; a winter and a summer UTC date shown in Cairo time)
- [X] T010 [P] Create `src/lib/images.ts` (`imageSrc(url | null)` → absolute URL from `IMAGES_BASE_URL` or `/placeholder.svg`; `imageAlt(product, color?)` → `"<product> – <color>"` or the product name; `CARD_SIZES`, `GALLERY_SIZES` from research R9) and `public/placeholder.svg`; tests in `tests/lib/images.test.ts`
- [X] T011 Create `src/lib/auth/jwt.ts` (`readExpiry(token)` → epoch seconds from the payload's `exp`, `null` for malformed tokens; no verification) and `src/lib/auth/cookies.ts` (`server-only`): cookie names, options (httpOnly, `sameSite: 'lax'`, `path: '/'`, `secure` in production, max-age from the expiries) and `writeSession(target, auth)`, `clearSession(target)`, `readUser(source)` working on any object with `get/set/delete` (the `cookies()` store, `NextRequest.cookies`, `NextResponse.cookies`), per contracts/session.md Cookies and data-model.md Session (`store_at`, `store_rt`, `store_user`); tests in `tests/lib/auth/jwt.test.ts` and `tests/lib/auth/cookies.test.ts` (attributes in production and development, max-age, base64url user round trip, tampered user cookie → `null`)
- [X] T012 Create `src/lib/auth/session.ts` (`server-only`): `getSession()` → `{ user }` from `store_user` when `store_rt` is present, else `null` (research R6); tests in `tests/lib/auth/session.test.ts` with the cookie-jar mock
- [X] T013 Build the shared layout per contracts/routes.md Layout: `src/app/layout.tsx` (`<html lang="en" dir="ltr">`, metadata defaults, header, `<main>`, footer), `src/components/layout/site-header.tsx` (logo link, slots for the category menu and account menu filled in US1/US3), `src/components/layout/search-box.tsx` (GET form to `/products`, field `search`, max 100), `src/components/layout/cart-slot.tsx` (empty reserved element with `data-slot="cart"`), `src/components/layout/site-footer.tsx`; `src/app/not-found.tsx`, `src/app/error.tsx` and `src/app/global-error.tsx` (own `<html>`/`<body>`, catches errors thrown by the root layout) (FR-029; both error pages show only `friendlyMessage` text, "Try again" and a home link — contracts/routes.md); tests in `tests/components/layout/*.test.tsx` and `tests/app/not-found.test.tsx`, `tests/app/error.test.tsx`, `tests/app/global-error.test.tsx`

**Checkpoint**: foundation ready — user stories can start; coverage ≥ 80%

---

## Phase 3: User Story 1 - Visitor browses and finds products (Priority: P1) 🎯 MVP

**Goal**: home, category menu, product list with URL-held search, filters, sort and pagination

**Independent Test**: no login; home shows 6 featured; `/products` 18 / 12 per page; `shoes` + 42 → 5;
Shoes → 6; reload keeps the list (spec US1, AC1–AC4)

- [X] T014 [US1] Create `src/lib/catalog/product-query.ts`: `parseProductQuery(searchParams)` with a zod schema using per-field `.catch()` defaults and `toSearchParams(query)` writing the canonical URL (defaults omitted, page reset helper), implementing data-model.md Product list query `search`, `category`, `color`, `size`, `minPrice`, `maxPrice`, `featured`, `sort`, `page` (and fixed page size 12); tests in `tests/lib/catalog/product-query.test.ts` (each invalid value falls back alone, min > max drops both, repeated values deduplicated, round trip)
- [X] T015 [P] [US1] Create `src/components/catalog/product-card.tsx` (next/image with `CARD_SIZES`, name, `formatMoney` price, color swatches with names for screen readers, link to `/products/<slug>`), `src/components/catalog/product-grid.tsx`, `src/components/catalog/empty-results.tsx` (message + "Clear filters" link to `/products`); tests in `tests/components/catalog/product-card.test.tsx`, `product-grid.test.tsx`, `empty-results.test.tsx` (placeholder when `mainImageUrl` is null)
- [X] T016 [US1] Create `src/components/layout/category-menu.tsx` (Client Component for open/close on phones; renders top-level categories and children as links to `/products?category=<slug>`) fed by `getCategories()` in `src/app/layout.tsx`, which catches a failed call and passes an empty list so the page still renders when the API is down (contracts/routes.md Layout); footer category links in `site-footer.tsx`; tests in `tests/components/layout/category-menu.test.tsx` (Men, Women, Shoes with children; keyboard open/close) and an updated layout test (API error → empty menu, page renders)
- [X] T017 [US1] Replace the placeholder `src/app/page.tsx` with `src/app/(store)/page.tsx`: featured products via `getProducts({ featured: true })` in a `ProductGrid`, entry points to each top-level category (contracts/routes.md `/`); test in `tests/app/home-page.test.tsx` (6 featured with EGP prices, 3 category links)
- [X] T018 [US1] Create `src/app/(store)/products/page.tsx`: `parseProductQuery(await searchParams)`, `getProducts` and `getFilterOptions` in parallel, result count, grid, `EmptyResults` (including page beyond the last), `notFound()` on `categoryNotFound`; `src/components/catalog/pagination.tsx` (links built with `toSearchParams`) and `src/components/catalog/sort-select.tsx` (Client Component; `router.push` of the canonical URL, page reset); tests in `tests/app/products-page.test.tsx`, `tests/components/catalog/pagination.test.tsx`, `sort-select.test.tsx`
- [X] T019 [US1] Create `src/components/catalog/filter-panel.tsx` (Client Component: colors and sizes checkboxes from `FilterOptions`, min/max price inputs, featured toggle, "Clear"; every change pushes `toSearchParams` with page reset) and `src/components/catalog/filter-drawer.tsx` (shadcn `Sheet` below `md`, sidebar from `md`); wire into the products page; tests in `tests/components/catalog/filter-panel.test.tsx` and `filter-drawer.test.tsx`
- [X] T020 [US1] Write `e2e/browse.spec.ts`: AC1 (6 featured, images, `EGP`), AC2 (18 total, 12 then 6; sort and a filter change the URL; reload shows the same), AC3 (`shoes` + size 42 → 5, equal to the API count fetched by the test runner — not the browser — from `/api/products?search=shoes&size=42`), AC4 (menu Men/Women/Shoes with children; Shoes → 6), empty-results message, phone viewport (375 px) opens the filter drawer and the list page has no horizontal scroll (`scrollWidth <= clientWidth`)

**Checkpoint**: US1 works end to end with no login

---

## Phase 4: User Story 2 - Visitor chooses a product's color, size and quantity (Priority: P1)

**Goal**: product page with color-linked images, size availability and quantity limit

**Independent Test**: `/products/classic-cotton-t-shirt`: 3 colors; White switches images and
disables L; Black/M max 1; unknown slug → 404 (spec US2, AC5–AC6)

- [X] T021 [P] [US2] Create `src/lib/catalog/variant-selection.ts`: pure `initialSelection(product)`, `selectColor`, `selectSize`, `setQuantity`, `availableSizes`, `maxQuantity`, implementing data-model.md Variant selection `colorId`, `sizeId`, `quantity` and their transitions; tests in `tests/lib/catalog/variant-selection.test.ts` (seed fixture: White/L unavailable, Black/M max 1, color change clears an unavailable size and lowers the quantity, no size → max 1, every size out → none available)
- [X] T022 [P] [US2] Create `src/components/product/product-gallery.tsx` (images of the selected color, main first, `GALLERY_SIZES`, first image `preload`, `imageAlt(product, color)`, placeholder when a color has no images); tests in `tests/components/product/product-gallery.test.tsx`
- [X] T023 [US2] Create `src/components/product/product-view.tsx` (Client Component using `variant-selection`: gallery, color radio group, size radio group with out-of-stock sizes `aria-disabled` and labelled, quantity −/+ bounded, "out of stock" message, reserved add-to-cart area `data-slot="add-to-cart"`); tests in `tests/components/product/product-view.test.tsx` with user-event (AC5)
- [X] T024 [US2] Create `src/app/(store)/products/[slug]/page.tsx`: `getProduct(slug)` → `notFound()` when `null`; `generateMetadata` (title `"<name> | Store"`, description ≤ 160 characters from the product); name, price, description, `ProductView`; tests in `tests/app/product-page.test.tsx` (renders, 404, metadata)
- [X] T025 [US2] Write `e2e/product.spec.ts`: AC5 (3 colors; White → image `src` changes and L disabled; Black + M → "+" disabled at 1) and AC6 (`/products/does-not-exist` → 404 page with links back)

**Checkpoint**: US1 and US2 work independently

---

## Phase 5: User Story 3 - Customer registers, logs in and logs out (Priority: P1)

**Goal**: forms validated like the API, session cookies set by Server Actions, header shows the user

**Independent Test**: register a new email → logged in with name in header; same email again →
error on email; demo customer login; wrong password → generic error; logout (spec US3, AC7–AC8, AC13)

- [X] T026 [P] [US3] Create `src/lib/validation/auth-schemas.ts` (`registerSchema`, `loginSchema`) implementing data-model.md Form models `Register.fullName`, `Register.email`, `Register.phone`, `Register.password`, `Login.email`, `Login.password`; tests in `tests/lib/validation/auth-schemas.test.ts` (boundaries 2/100, 256, 20, 8/128; `+20100` ok, `20a` and `++20` fail; a password with letters of another script and a digit passes; no digit fails)
- [X] T027 [P] [US3] Create the pure `src/lib/auth/return-url.ts` `safeReturnUrl(raw, fallback)` per research R7; tests in `tests/lib/auth/return-url.test.ts` with every case listed in R7
- [X] T028 [US3] Create `src/lib/auth/actions.ts` (`'use server'`): `loginAction`, `registerAction`, `logoutAction` per contracts/session.md Server Actions (re-validate with the zod schemas; `writeSession` on success; redirect to `safeReturnUrl(returnUrl, '/' or '/admin' by role)`; `invalidCredentials` → one generic `formError`; `emailAlreadyExists` → `fieldErrors.email`; `validationFailed` → `fieldErrors`; logout calls the API in `try` and always `clearSession` in `finally`, then redirects `/`); tests in `tests/lib/auth/actions.test.ts` (cookie-jar and `next/navigation` `redirect` mocked; logout clears cookies when the API fails)
- [X] T029 [P] [US3] Create `src/components/auth/login-form.tsx` (Client Component: react-hook-form + `zodResolver(loginSchema)`, hidden `returnUrl`, calls `loginAction`, applies `fieldErrors` with `setError`, shows `formError`, pending state) and `src/app/(auth)/login/page.tsx` (reads `returnUrl`; link to register keeping it); tests in `tests/components/auth/login-form.test.tsx` and `tests/app/login-page.test.tsx`
- [X] T030 [P] [US3] Create `src/components/auth/register-form.tsx` (same pattern with `registerSchema`; server field errors such as `emailAlreadyExists` land on the email field without clearing other fields) and `src/app/(auth)/register/page.tsx`; tests in `tests/components/auth/register-form.test.tsx` and `tests/app/register-page.test.tsx`
- [X] T031 [US3] Create `src/components/layout/account-menu.tsx` (visitor: "Log in", "Register"; logged in: full name, admins also "Admin", "Log out" as a form posting `logoutAction`) and render it in `site-header.tsx` from `getSession()`, passing only `{ fullName, role }` to client code (contracts/session.md); tests in `tests/components/layout/account-menu.test.tsx` and the updated header test
- [X] T032 [US3] Create `src/app/account/page.tsx`: no session → `redirect('/login?returnUrl=/account')`; calls `me()` with the session; on `ApiError` 401 → `redirect('/auth/session-ended?returnUrl=/account')`; shows full name and email. Create the Route Handler `src/app/auth/session-ended/route.ts` per contracts/session.md (deletes the three cookies with `clearSession`, redirects to `/login?returnUrl=<safeReturnUrl(returnUrl, '/')>`) so a stale session cannot loop between `/account` and `/login`; tests in `tests/app/account-page.test.tsx` and `tests/app/session-ended-route.test.ts` (cookies deleted, unsafe `returnUrl` replaced)
- [X] T033 [US3] Write `e2e/auth.spec.ts`: AC7 (register a unique `e2e-<timestamp>@example.com` → name in header; register it again in upper case → error on the email field) and AC8 (demo customer → "Demo Customer"; wrong password and unknown email → the same generic message)

**Checkpoint**: US1–US3 work; header reflects the session

---

## Phase 6: User Story 4 - Protected areas send people to the right place (Priority: P2)

**Goal**: one route-rule table enforced in the proxy; not-allowed and admin placeholder pages

**Independent Test**: `/account` and `/admin` as visitor, customer and admin; `returnUrl` cases
(spec US4, AC9–AC10)

- [X] T034 [P] [US4] Create the pure `src/lib/auth/route-rules.ts` `decideRoute(pathname, search, user)` implementing the research R6 table (`/account`, `/admin` and sub-paths, `/login`, `/register`, everything else; login redirect carries `returnUrl` = path + query; logged-in users on `/login`/`/register` go to `safeReturnUrl` of their `returnUrl` or the role default); tests in `tests/lib/auth/route-rules.test.ts` covering every cell of the table
- [X] T035 [US4] Create `src/proxy.ts` (`export function proxy`, `config.matcher` excluding `_next/static`, `_next/image`, `favicon.ico` and `public/` files — research R6): reads the user with `readUser(request.cookies)`, applies `decideRoute` (redirect, or rewrite to `/not-allowed` with status 403); create `src/app/not-allowed/page.tsx` and `src/app/admin/page.tsx` (placeholder; admin-only by the proxy, and the page itself checks `getSession()` role as defense in depth); the matcher must not exclude `/auth/session-ended`, and the proxy lets that path through for every user; tests in `tests/proxy.test.ts` (node environment, `NextRequest`; includes the stale-session case: `/auth/session-ended` passes through with cookies present, and the following `/login` request without cookies is not redirected), `tests/app/not-allowed-page.test.tsx`, `tests/app/admin-page.test.tsx`
- [X] T036 [US4] Write `e2e/protection.spec.ts`: AC9 (admin login → `/admin`; customer opens `/admin` → not-allowed text and status 403; visitor opens `/account` → `/login?returnUrl=%2Faccount` → login → `/account`; admin opens `/login` and `/account` → `/admin`) and AC10 (`returnUrl=https://evil.com` and `//evil.com` → home after login)

**Checkpoint**: route protection complete

---

## Phase 7: User Story 5 - Session stays alive safely (Priority: P2)

**Goal**: silent renewal in the proxy with at most one refresh per refresh token

**Independent Test**: parallel requests with an expired access token → exactly one refresh call;
deleting `store_at` and reloading keeps the user logged in; no token readable by scripts
(spec US5, AC11–AC13)

- [X] T037 [US5] Create `src/lib/auth/renewal.ts` (`server-only`) per research R3 and data-model.md Renewal cache `inFlight`, `recent` (`RenewalResult` `renewed | rejected | failed`; key SHA-256 hex via `node:crypto`; 30 s result cache for `renewed`/`rejected` only; sweep of expired entries on each call; test-only reset export); tests in `tests/lib/auth/renewal.test.ts` (node environment; MSW counts `/api/auth/refresh` with a 50 ms delay): 10 parallel calls → 1 refresh and identical results; a call within 30 s → still 1; after 30 s (fake timers) the new token → 2; 401 → `rejected` shared by all; 500 / network error → `failed`, not cached (next call refreshes again). Critical area: explain the implementation in the report
- [X] T038 [US5] Add renewal to `src/proxy.ts` per contracts/session.md "Proxy per request" step 2 (renew when `store_rt` is present and `store_at` is missing or `readExpiry` ≤ now + 30 s; `renewed` → `writeSession` on the request and the response; `rejected` → `clearSession` on both; `failed` → unchanged, visitor for this request; changed cookies also applied to redirect and rewrite responses; route decision uses the user after renewal); tests in `tests/proxy.test.ts`: AC12 (5 parallel `proxy()` calls with an expired `store_at` → 1 refresh call, every response sets the same new cookies), a valid token → no refresh, rejected → three cookies deleted and `/account` redirects to login, failed → cookies untouched. Critical area: explain the implementation in the report
- [X] T039 [US5] Write `e2e/session.spec.ts`: AC11 (log in as the customer, delete `store_at` from the browser context, reload → still "Demo Customer" and new `store_at`/`store_rt` values; `document.cookie` contains no `store_`; `localStorage`/`sessionStorage` empty) and AC13 (log out → the three cookies are gone; Back → `/account` request lands on login)

**Checkpoint**: all five stories complete

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T040 Final verification (no commit unless a fix is needed, which then uses this task's ID): in `frontend/` run `lint`, `typecheck`, `test:coverage` (report lines and branches; ≥ 80%) and `test:e2e`; walk the quickstart.md Validate table; search `src/` for `NEXT_PUBLIC_`, `localStorage`, `sessionStorage`, `console.`, `debugger` and client-side `fetch(` (none allowed); `git diff develop --stat -- backend` is empty; every file under `src/lib/api/**`, `src/lib/auth/**` (except the pure helpers) and `src/lib/config.ts` imports `server-only`
- [X] T041 Mark all tasks `[X]` in `specs/005-frontend-store/tasks.md` (commit `docs #F005 mark 005-frontend-store tasks complete`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (T001–T004)**: in order (T002 needs the app, T003/T004 need `package.json`)
- **Foundational (T005–T013)**: after Setup; blocks every story
- **US1 (T014–T020)** and **US2 (T021–T025)**: after Foundational; independent of each other
- **US3 (T026–T033)**: after Foundational; independent of US1/US2 (header already exists)
- **US4 (T034–T036)**: needs US3 (login, `safeReturnUrl`, account page)
- **US5 (T037–T039)**: needs US4 (`src/proxy.ts`)
- **Polish (T040–T041)**: after all stories

### Within Each Story

- Pure helpers first, then components, then pages, then the Playwright spec
- Each task ships with its tests; the e2e spec is the story's last task

### Parallel Opportunities

- Foundational: T005, T006, T009, T010 in parallel; T007 → T008; T011 → T012; T013 after T005
- US1: T015 alongside T014; US2: T021 and T022 in parallel; US3: T026, T027 in parallel, then
  T029 and T030 in parallel after T028; US4: T034 alongside late US3 work
- US1, US2 and US3 can proceed in parallel once Foundational is done

---

## Parallel Example: after Foundational

```text
Task: "T014 [US1] product-query.ts"            Task: "T021 [US2] variant-selection.ts"
Task: "T015 [US1] product-card / grid / empty" Task: "T022 [US2] product-gallery.tsx"
Task: "T026 [US3] auth-schemas.ts"             Task: "T027 [US3] return-url.ts"
```

## Parallel Example: User Story 3 forms

```text
Task: "T029 [US3] login-form.tsx + login page"
Task: "T030 [US3] register-form.tsx + register page"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Setup and Foundational (T001–T013)
2. US1 (T014–T020): a browsable store with no accounts
3. **Stop and validate**: quickstart rows 1–4

### Incremental Delivery

1. US2 → product choice (rows 5–6)
2. US3 → accounts (rows 7–8)
3. US4 → protected areas (rows 9–10)
4. US5 → silent, single renewal (rows 11–13); row 14 is checked by every e2e spec from T004 on

---

## Notes

- Commit `specs/005-frontend-store/` (spec, plan, research, data-model, contracts, quickstart,
  checklist, tasks) before T001 as `docs #F005 add 005-frontend-store spec and plan`.
- E2E specs need the API and `OnlineStore_E2E` (quickstart.md); they never touch `OnlineStore`.
- If a task turns out to need a package outside research R13, stop and ask.
