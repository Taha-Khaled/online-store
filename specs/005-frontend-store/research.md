# Research: Frontend Store (005-frontend-store)

Sources: the Next.js 16.4.6 docs bundled in the `next` package (`dist/docs`), the npm registry on
2026-11-29, `specs/002-backend-core/contracts/api.md` and the 004 contract (image URLs).

## R1. Where cookies can be written (the key constraint)

- **Decision**: token renewal during a page load runs in `src/proxy.ts` (the Next.js 16 name for
  middleware). Server Components only read cookies. Login, register and logout are Server Actions
  and write cookies themselves.
- **Finding** (`04-functions/cookies.md`): `cookies().set/delete` work only in a Server Function
  (Server Action) or a Route Handler. A Server Component cannot persist a renewed token pair, so
  renewing there would rotate the refresh token on the API and lose the new one: the next request
  would present the old (rotated) token and trigger reuse detection (002 FR-023).
- **How the page sees the new token**: the proxy writes the new pair twice:
  1. on the incoming request (`request.cookies.set(...)`, then
     `NextResponse.next({ request: { headers: request.headers } })`), so `cookies()` in the
     Server Components of the same request read the new access token;
  2. on the response (`response.cookies.set(...)`), so the browser stores them.
- **Server Actions**: the proxy also runs for Server Action POSTs on matched routes
  (`proxy.md` "Execution order"), so actions see a fresh token too. Per the docs, actions still
  check the session themselves and never rely on the proxy alone.
- **A 401 inside a Server Component** (e.g. `/api/auth/me` on `/account`): no renewal there. A
  protected page redirects to the Route Handler `/auth/session-ended?returnUrl=<path>`, which
  deletes the three cookies and redirects to `/login?returnUrl=<path>`. Redirecting straight to
  `/login` would loop: the cookies would still be present, so the proxy would treat the user as
  logged in and send them from `/login` back to the page (analysis finding U1). Cases: the API is
  down so renewal `failed`, or the user no longer exists.
- **Alternatives rejected**: renewal in a Route Handler called by the browser (an extra round trip
  on every expiry, and the first render would still use the expired token); renewal in Server
  Components (cannot save cookies, see above).

## R2. Proxy runtime (single-renewal map)

- **Decision**: rely on the proxy's default Node.js runtime; nothing to configure.
- **Finding** (`03-file-conventions/proxy.md`, "Runtime"): "Proxy defaults to using the Node.js
  runtime. The `runtime` config option is not available in Proxy files. Setting the `runtime` config
  option in Proxy will throw an error." Version history: v15.5 Node.js middleware stable; v16.0
  middleware renamed to proxy, Node.js by default. `middleware.ts` is deprecated; we use
  `proxy.ts` with `export function proxy(...)`.
- **Consequence**: the proxy runs inside the same `next start` Node process as the rest of the
  app, so a module-level `Map` is shared by all requests of that process. `node:crypto` is
  available for hashing the refresh token.
- **Limit** (confirmed spec default): the guarantee holds per process. MonsterASP runs one Node
  process per site; a cluster or several instances would need a shared store.

## R3. Single renewal per refresh token (FR-008, critical)

- **Decision**: module `lib/auth/renewal.ts`, a single-flight with a short result cache:
  - key: SHA-256 (hex) of the refresh token — the raw token is never a map key or logged;
  - `inFlight: Map<key, Promise<RenewalResult>>`: the first caller starts `POST /api/auth/refresh`;
    every concurrent caller with the same token awaits the same promise;
  - `recent: Map<key, { result, expiresAt }>`: when the promise settles, the result (new pair or
    "rejected") is kept for 30 s and the in-flight entry removed. A request that arrives with the
    old cookie just after the renewal (second tab, prefetch, a request already on the wire) gets the
    cached new pair instead of renewing again;
  - expired cache entries are removed on access and by a sweep on each call (no timers), so the
    map stays small.
- **Rejected renewal** (401 `invalidRefreshToken` or 400): result "rejected" is cached too, so
  concurrent requests all clear cookies without retrying. A network error or 5xx is **not** cached
  and does not clear cookies: the request proceeds as a visitor for that render and the next
  request may retry (avoids logging users out during an API restart).
- **When to renew**: in the proxy, when a refresh cookie exists and the access token is missing or
  its `exp` is within 30 s (confirmed default). `exp` is read by decoding the JWT payload without
  verification (routing only; the API verifies, R6).
- **Alternatives rejected**: a lock per user id (the id is in the unverified token; the refresh
  token is the actual thing that must not be presented twice); renewing in the browser (tokens would
  have to reach JavaScript).

## R4. Cookies

- **Decision** (one module `lib/auth/cookies.ts`):

  | Cookie | Value | Max-age |
  |---|---|---|
  | `store_at` | access token | until `accessTokenExpiresAt` |
  | `store_rt` | refresh token | until `refreshTokenExpiresAt` |
  | `store_user` | base64url JSON `{ id, fullName, email, role }` | until `refreshTokenExpiresAt` |

  All: `httpOnly`, `sameSite: 'lax'`, `path: '/'`, `secure` when `NODE_ENV === 'production'`
  (constitution 1.8.3: Secure over HTTPS; plain-HTTP local development exempt).
- **Why a user cookie**: the access token has no full name (002 claims: `sub`, `email`, `role`), and
  the header must show the name without an API call on every page. It is httpOnly too, so the name
  never needs to reach browser JavaScript as a token-bearing value. It is unverified: used only for
  display and routing (FR-016).
- **Access cookie expiring before the refresh cookie** is intended: a missing `store_at` with a
  present `store_rt` simply means "renew".
- **Secure on plain HTTP in local runs**: development (`next dev`) is not production, so no Secure
  flag. End-to-end tests run `next start` (production) on `http://localhost`; Chromium treats
  `localhost` as a secure context and accepts Secure cookies there, so no override is needed. If
  that ever fails, the fallback is to run the e2e server with `next dev`, not a new config switch.

## R5. Server-side API client

- **Decision**: `lib/api/client.ts` (`import 'server-only'`): `apiFetch<T>(path, { method, query,
  body, auth })`. Base URL from `API_BASE_URL` (server env, no `NEXT_PUBLIC_` prefix); JSON in/out;
  `cache: 'no-store'`; with `auth: true` it reads `store_at` via `cookies()` and adds
  `Authorization: Bearer`. Query arrays are written as repeated keys (`color=Black&color=White`),
  as the API expects.
- **Errors**: any non-2xx is parsed into `ApiError { status, code, message, fieldErrors, details }`;
  a body that is not the error shape becomes `code: 'unexpected'`; a network failure becomes
  `code: 'networkError'`. `lib/api/error-messages.ts` maps codes to friendly messages
  (`invalidCredentials` → "Email or password is incorrect.", `emailAlreadyExists` → "An account with
  this email already exists.", unknown → "Something went wrong. Please try again."). Field keys
  (`email`, `fullName`, `phone`, `password`) map onto form fields as-is (camelCase in both).
- **Renewal call**: `renewal.ts` calls the refresh endpoint through the same client
  (`auth: false`).
- **`server-only` package**: approved by the developer (2026-11-29); marks `lib/api/**`,
  `lib/auth/**` (except pure helpers used by tests) and `lib/config.ts` so a Client Component
  import fails the build.

## R6. Reading the session and route rules

- **Decision**: `lib/auth/session.ts` `getSession()` reads `store_user` (and whether `store_rt`
  exists) via `cookies()`; returns `{ user } | null`. Pure route logic lives in
  `lib/auth/route-rules.ts` `decideRoute(pathname, user)` → `next | redirectLogin | redirect(path) |
  notAllowed`, unit-tested without Next.js:

  | Path | Visitor | Customer | Admin |
  |---|---|---|---|
  | `/account` | login + returnUrl | next | `/admin` |
  | `/admin`, `/admin/*` | login + returnUrl | not allowed (rewrite to `/not-allowed`, 403) | next |
  | `/login`, `/register` | next | home (or safe `returnUrl`) | `/admin` |
  | anything else | next | next | next |

- `/checkout` (006) is added to the same table then.
- **Not allowed** is a rewrite (URL stays `/admin`, status 403) to an internal `not-allowed` page,
  not a redirect, so the user sees why. Next.js's `forbidden()` is experimental
  (`authInterrupts`); not used.
- **Proxy matcher**: everything except `_next/static`, `_next/image`, `favicon.ico` and files in
  `public/` (docs: "Negative matching"). Prefetch requests are not excluded, so they also get a
  valid token; the single-flight makes this safe.

## R7. `returnUrl` safety (FR-014)

- **Decision**: `lib/auth/return-url.ts` `safeReturnUrl(raw, fallback)`: decode once (invalid
  encoding → fallback), then accept only if it starts with exactly one `/`, the second character is
  not `/` or `\`, it contains no `\`, no control characters, and `new URL(value, 'http://x').origin`
  is still `http://x`; paths to `/login` or `/register` → fallback. Tests: `/account` ✓,
  `/products?color=Black` ✓, `https://evil.com`, `//evil.com`, `/\evil.com`, `%2F%2Fevil.com`,
  `/%2F%2Fevil.com` → after decoding `//evil.com` ✗, `javascript:alert(1)`, empty, `/login` ✗.
- Fallback: `/` for customers, `/admin` for admins.

## R8. Product list query in the URL

- **Decision**: `lib/catalog/product-query.ts` with a zod schema where each field uses `.catch()` so
  an invalid value becomes its default (confirmed spec default) instead of failing the whole parse:
  `search` (trimmed, ≤ 100), `category` (slug pattern), `color[]`, `size[]`, `minPrice`,
  `maxPrice` (≥ 0; if min > max both dropped), `featured` (`true` only), `sort`
  (`newest|priceAsc|priceDesc|nameAsc`, default `newest`), `page` (int ≥ 1). Page size is fixed at
  12 and not in the URL. URL parameter names equal the API's.
- `toSearchParams(query)` writes the canonical URL (defaults omitted) — used by filters, sort and
  pagination; changing any filter resets `page`.
- Unknown category → API 404 `categoryNotFound` → `notFound()`.
- The header search box is a plain GET `<form action="/products">` (works without JavaScript).
  Filters, sort and pagination are links or `router.push` of the canonical URL; the page re-renders
  on the server.

## R9. Images

- **Decision**: `next/image` everywhere. `IMAGES_BASE_URL` (server env) is the API's public origin;
  API image paths (`/images/products/...`, `/images/uploads/...`) are made absolute with it in
  `lib/images.ts`. `next.config.ts` sets `images.remotePatterns: [new URL(`${IMAGES_BASE_URL}/images/**`)]`.
- **Finding**: Next.js 16 blocks optimizing images whose host resolves to a private IP unless
  `images.dangerouslyAllowLocalIP: true` (`02-components/image.md`, v16.0.0). The config sets it
  only when the images host is `localhost`/`127.0.0.1` (local dev and e2e).
- **Consequence for FR-004 / AC14**: optimized images are fetched by the Next.js server through
  `/_next/image`, so the browser makes **no** request to the API host at all. The e2e check asserts
  "no request to the API origin" (stricter than "images only").
- Missing image → `public/placeholder.svg` (local, `unoptimized`). Alt text:
  `"<product> – <color>"`, or the product name when no color applies (cards).
- `sizes`: cards `(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw`; product gallery
  `(min-width: 1024px) 50vw, 100vw`. The first gallery image and the home hero cards use `preload`
  (`priority` is deprecated in 16).

## R10. Forms

- **Decision**: react-hook-form 7.92 + zod 4 through `@hookform/resolvers/zod` (approved
  2026-11-29). Schemas in `lib/validation/auth-schemas.ts`, mirroring 002 FR-013/FR-014: full name
  2–100 (trimmed); email valid, ≤ 256; phone ≤ 20, `^\+?[0-9]+$`; password 8–128 with at least one
  letter (`\p{L}`) and one digit (`\p{Nd}`) — "letters and digits of any script" as in 002;
  login: email and password required, password ≤ 128.
- Submission: the form calls a Server Action (`loginAction`, `registerAction`) that returns
  `{ ok: false, formError?, fieldErrors? }` or redirects. Field errors are applied with
  `setError`; `invalidCredentials` becomes one generic form error (FR-025).
- After a Server Action that sets or deletes cookies, Next.js refreshes the client router cache, so
  the header reflects the new session without a full reload.

## R11. Logout and "back" (AC13)

- **Decision**: `logoutAction` reads `store_rt`, calls `POST /api/auth/logout` in `try`, always
  deletes the three cookies in `finally`, then `redirect('/')`.
- `/account` and `/admin` read cookies, so they are dynamic and served `Cache-Control: private,
  no-cache, no-store`; Chromium keeps no-store pages out of the back/forward cache. Deleting cookies
  in a Server Action clears the client router cache. A back navigation therefore requests `/account`
  again and the proxy redirects to login. Verified by an e2e test, not assumed.

## R12. Formatting

- Money: `Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' })` → e.g. `EGP 350.00`;
  one helper `formatMoney`. Dates: `Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo',
  dateStyle: 'medium', timeStyle: 'short' })` → helper `formatCairoDate` (used by 006 orders; tested
  now, including a DST date). Both are pure and server-renderable.
- The exact output strings are pinned in tests on Node 24 (ICU full by default).

## R13. Versions (npm, 2026-11-29) and Node

- **Node**: 24 LTS (developer decision 2026-11-29; local machine moves from 20.20.0 with
  `nvm install 24`). Required by vitest 5, msw 3, jsdom 31, eslint 10, jest-dom 8. `package.json`
  `engines.node: ">=24"`; `.nvmrc`: `24`. MonsterASP must offer Node 22+ (check before deploy).
- **TypeScript 6.0.3, not 7.0.2**: `typescript-eslint` 8.74 (used by `eslint-config-next`) requires
  `typescript >=4.8.4 <6.1.0`; TS 7 has no JavaScript API yet. Next.js 16 supports TS 6.
- Pinned exact versions:

  | Runtime | Version | Dev | Version |
  |---|---|---|---|
  | next | 16.4.6 | typescript | 6.0.3 |
  | react, react-dom | 19.3.1 | @types/node | 26.6.11 |
  | react-hook-form | 7.92.0 | @types/react | 19.3.3 |
  | zod | 4.6.7 | @types/react-dom | 19.3.0 |
  | @hookform/resolvers | 7.0.9 | eslint | 10.16.0 |
  | lucide-react | 1.84.0 | eslint-config-next | 16.4.6 |
  | server-only | 0.0.1 | tailwindcss, @tailwindcss/postcss | 4.3.5 |
  | radix-ui | 1.8.1 | tw-animate-css | 1.4.0 |
  | class-variance-authority | 0.7.1 | vitest, @vitest/coverage-v8 | 5.1.2 |
  | clsx | 2.1.1 | @testing-library/react | 16.3.3 |
  | tailwind-merge | 3.7.1 | @testing-library/user-event | 14.6.13 |
  | | | @testing-library/jest-dom | 8.0.0 |
  | | | jsdom | 31.0.1 |
  | | | msw | 3.0.8 |
  | | | @playwright/test | 1.65.1 |

- `shadcn` 4.23.1 is run with `npx shadcn@4.23.1` to generate components; not installed.
- `@vitejs/plugin-react` is **not** needed: Vitest 5 runs on Vite 8, whose Oxc transform handles
  TSX with the automatic JSX runtime; path aliases use Vite's `resolve.tsconfigPaths`. If either
  turns out to be insufficient during setup, stop and ask before adding a plugin.
- Approval: the developer approved the build/dev tooling, shadcn/ui component dependencies,
  `@hookform/resolvers` and `server-only` on 2026-11-29; recorded in constitution 1.8.2 with Node.js 24 LTS.

## R14. Tests

- **Vitest** (`vitest.config.ts`): `environment: 'jsdom'` by default, `node` for `lib/api/**`,
  `lib/auth/**` and `proxy.test.ts` (per-file `// @vitest-environment node`). Setup file starts the
  MSW server (`msw/node`) with handlers built from the 002 contract and the seed-like fixtures in
  `tests/fixtures/`; `onUnhandledRequest: 'error'`. `next/headers` `cookies()` and
  `next/navigation` are mocked in unit tests with a small in-memory cookie jar helper.
- **Coverage**: v8 over all files under `src/`, thresholds 80 lines / 80 branches; excluded only
  what constitution 1.8.0 allows: `src/components/ui/**`, `*.config.*` and type-only files
  (`src/**/types.ts`). Pages and layouts are included and tested.
- **Single-renewal test (FR-035, AC12)**: MSW handler for `/api/auth/refresh` counts calls and
  delays 50 ms; `Promise.all` of 10 `renewSession(sameToken)` → 1 call, 10 identical results; then a
  call within 30 s → still 1; after 30 s (fake timers) with the **new** token → 2. Plus a proxy-level
  test: 5 parallel `proxy(new NextRequest(...))` with an expired `store_at` → 1 refresh call, every
  response sets the same new cookies. Rejected renewal → all responses delete the three cookies.
- **Playwright** (`e2e/`): Chromium only. `playwright.config.ts` `webServer` starts (1) the API
  with `dotnet run --project ../backend/src/Store.API --launch-profile http` and env
  `ConnectionStrings__Store=...Database=OnlineStore_E2E...`, `Seed__AdminPassword`,
  `Seed__CustomerPassword` from the e2e env; (2) the frontend with `npm run build && npm run start`.
  The API runs in Development, so it migrates and seeds `OnlineStore_E2E` on first start; tests are
  read-only except registrations with unique emails, so the database can be reused. Reset:
  `dotnet ef database drop` against that connection (quickstart).
- AC11 in e2e: delete `store_at` from the browser context, reload → still logged in and new
  `store_at`/`store_rt` cookies set; `page.evaluate(() => document.cookie)` contains no `store_`.
- AC14: `page.on('request')` collects URLs in every test; an afterEach asserts none has the API
  origin.
