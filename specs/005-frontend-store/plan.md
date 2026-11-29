# Implementation Plan: Frontend Store — App, BFF Authentication & Public Catalog

**Branch**: `feat/005-frontend-store` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-frontend-store/spec.md`

**Tracking**: GitHub issue #11 (shared with 006, 007). Commits `<type> #F005-T0xx <summary>`, one
task per commit, tests green at every commit; commits outside the task list use `#F005`. The PR
into `develop` includes `Refs #11` (constitution 1.8.1).

## Summary

Create the Next.js 16 store under `/frontend`: a server-rendered catalog (home, product list with
URL-held filters, product page with a color/size/quantity picker), and BFF authentication where
tokens live only in httpOnly cookies. Renewal runs in `src/proxy.ts` (Node.js runtime, the only
place a page request can save cookies) through a single-flight per refresh token with a 30 s result
cache, so the API never sees a rotated token twice. Login, register and logout are Server Actions;
route rules (`/account`, `/admin`, auth pages) are one pure function used by the proxy. All API
calls go through one server-only client; images are optimized by the Next.js server, so the browser
never contacts the API host. No backend change.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node.js 24 LTS; React 19.3.1; Next.js 16.4.6
(App Router) — [research R13](research.md#r13-versions-npm-2026-11-29-and-node)

**Primary Dependencies**: next, react, react-dom, tailwindcss 4.3.5, shadcn/ui (radix-ui,
class-variance-authority, clsx, tailwind-merge, tw-animate-css), react-hook-form 7.92.0, zod 4.6.7,
@hookform/resolvers 7.0.9, lucide-react 1.84.0, server-only 0.0.1 — all pinned exactly; extra
packages approved by the developer 2026-11-29

**Storage**: none; session in three httpOnly cookies ([contracts/session.md](contracts/session.md));
in-memory renewal cache in the server process

**Testing**: Vitest 5.1.2 + @vitest/coverage-v8, React Testing Library 16.3.3, user-event,
jest-dom 8, jsdom 31, MSW 3.0.8 (fake API); Playwright 1.65.1 (Chromium) against the local API
with a throwaway `OnlineStore_E2E` database

**Target Platform**: Node.js site on MonsterASP.NET (`next start`), modern browsers; local dev on
Windows

**Project Type**: web application (frontend only; consumes the 002–004 API)

**Performance Goals**: pages render server-side in under 1 s locally against the local API;
home → chosen variant under 1 minute for a user (SC-002)

**Constraints**: no token readable by browser JavaScript; no browser request to the API host; at
most one refresh per refresh token per server process; no `NEXT_PUBLIC_` config; no backend files
changed

**Scale/Scope**: 8 routes (+ 404, error, not-allowed), 1 proxy, 3 Server Actions, ~20 components,
9 API endpoints used (categories, products, product details, filters; auth register, login,
refresh, logout, me)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Status | How |
|---|---|---|
| III. BFF: JWT in httpOnly, Secure cookie on the store's domain, forwarded from the server | ✅ | `store_at`/`store_rt`/`store_user` httpOnly, SameSite Lax; Bearer added by the server client ([R4](research.md#r4-cookies), [R5](research.md#r5-server-side-api-client)); Secure in production (HTTPS), plain-HTTP local development exempt (1.8.3) |
| III. Browser never calls the API (except public images) | ✅ | no client-side fetch to the API; `API_BASE_URL` server-only; images via `/_next/image` so not even images ([R9](research.md#r9-images)); e2e network check |
| III. API reads token only from the Bearer header, never sets cookies | ✅ | unchanged backend; cookies are set by the store only |
| III. Secrets never committed | ✅ | `.env.local` git-ignored; `.env.example` holds only local URLs; e2e passwords from env |
| III. Sort/filter options from a fixed set | ✅ | zod enum for `sort`; filter values passed as query parameters ([R8](research.md#r8-product-list-query-in-the-url)) |
| V. Dates UTC, shown in Cairo time | ✅ | `formatCairoDate` with `Africa/Cairo` ([R12](research.md#r12-formatting)) |
| Frontend: App Router + shadcn/ui; product pages Server Components; interactive parts Client Components | ✅ | pages server-rendered; picker, filters, menus, forms are `'use client'` |
| Frontend: all API calls through server code | ✅ | Server Components, Server Actions, proxy — all via `lib/api/client.ts` (`server-only`) |
| Frontend: API image host allowed in `next/image` config | ✅ | `remotePatterns` from `IMAGES_BASE_URL` |
| Frontend: Middleware protects `/admin`, `/account`, `/checkout` | ✅ | `src/proxy.ts` (Next.js 16 renamed middleware to proxy, [R2](research.md#r2-proxy-runtime-single-renewal-map)); `/checkout` joins the same table in 006 |
| Frontend: guest cart in localStorage, merged on login | n/a | 006 |
| Business: English only, LTR, EGP | ✅ | `lang="en" dir="ltr"`; `formatMoney` EGP |
| Workflow: frontend/backend separation | ✅ | only `frontend/` and `specs/005-*` change |
| Workflow: work items `#F005-T0xx`; `Refs #11` (1.8.1) | ✅ | Tracking above |
| Workflow: TypeScript strict | ✅ | `tsconfig.json` `strict: true` |
| Workflow: frontend coverage 80% lines/branches, Vitest; exclusions | ✅ | [R14](research.md#r14-tests) |
| Workflow: approved dependencies; Node.js 24 LTS runtime | ✅ | every package in [R13](research.md#r13-versions-npm-2026-11-29-and-node) is on the 1.8.2 list |
| Workflow: local DB only; other DBs need approval | ✅ | e2e uses local `OnlineStore_E2E`, never `OnlineStore` |
| AI-assisted critical areas (variants/stock, checkout, order transitions) | n/a | no stock or order logic in the frontend; variant picker only reads `inStock`/`maxQuantity` |

**Post-design re-check (after Phase 1 and the analysis fixes)**: all ✅; no deviations.

## Project Structure

### Documentation (this feature)

```text
specs/005-frontend-store/
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── session.md       # cookies, proxy, renewal, Server Actions
│   └── routes.md        # pages, layout, redirects
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (all new, under `frontend/`)

```text
frontend/
├── package.json  package-lock.json  .nvmrc  .env.example  .gitignore
├── next.config.ts            # remotePatterns + dangerouslyAllowLocalIP from IMAGES_BASE_URL
├── tsconfig.json  eslint.config.mjs  postcss.config.mjs  components.json
├── vitest.config.ts  playwright.config.ts
├── public/placeholder.svg
├── src/
│   ├── proxy.ts                         # renewal + route rules
│   ├── app/
│   │   ├── layout.tsx  globals.css  not-found.tsx  error.tsx  global-error.tsx
│   │   ├── auth/session-ended/route.ts          # clears cookies → login (no redirect loop)
│   │   ├── (store)/page.tsx                       # home
│   │   ├── (store)/products/page.tsx
│   │   ├── (store)/products/[slug]/page.tsx
│   │   ├── (auth)/login/page.tsx  (auth)/register/page.tsx
│   │   ├── account/page.tsx
│   │   ├── admin/page.tsx
│   │   └── not-allowed/page.tsx
│   ├── lib/
│   │   ├── config.ts                    # API_BASE_URL, IMAGES_BASE_URL (server-only, validated)
│   │   ├── api/  client.ts  errors.ts  error-messages.ts  types.ts  catalog.ts  auth.ts
│   │   ├── auth/ cookies.ts  jwt.ts  renewal.ts  session.ts  route-rules.ts  return-url.ts  actions.ts
│   │   ├── catalog/product-query.ts
│   │   ├── validation/auth-schemas.ts
│   │   ├── format/ money.ts  date.ts
│   │   ├── images.ts
│   │   └── utils.ts                     # shadcn cn()
│   └── components/
│       ├── ui/                          # generated shadcn (button, input, label, sheet, dropdown-menu, …)
│       ├── layout/ site-header.tsx  category-menu.tsx  search-box.tsx  account-menu.tsx  cart-slot.tsx  site-footer.tsx
│       ├── catalog/ product-card.tsx  product-grid.tsx  filter-panel.tsx  filter-drawer.tsx  sort-select.tsx  pagination.tsx  empty-results.tsx
│       ├── product/ product-gallery.tsx  variant-picker.tsx
│       └── auth/ login-form.tsx  register-form.tsx
├── tests/                               # Vitest: mirrors src/ (unit + component)
│   ├── setup.ts  msw/handlers.ts  msw/server.ts  fixtures/*.ts  helpers/cookie-jar.ts
│   └── …
└── e2e/  browse.spec.ts  product.spec.ts  auth.spec.ts  protection.spec.ts  session.spec.ts  fixtures.ts
```

**Structure Decision**: a single Next.js app in `/frontend` (constitution Repository Layout), `src/`
layout with `app/` routes, `lib/` for server logic and pure helpers, `components/` for UI. Route
groups `(store)` and `(auth)` share the root layout; `/account`, `/admin` and `/not-allowed` are
top-level. Vitest tests in `tests/`, Playwright in `e2e/`. Nothing under `backend/` changes.

## Key design points

1. **Renewal only in the proxy** ([R1](research.md#r1-where-cookies-can-be-written-the-key-constraint)):
   decode `exp`, renew within 30 s, write the new pair to the request (this render) and the response
   (browser). Server Components never renew; a 401 on a protected page redirects to the
   `/auth/session-ended` Route Handler, which clears the cookies before sending the user to login,
   so the proxy cannot bounce them back (no redirect loop).
2. **Single-flight + 30 s cache** keyed by SHA-256 of the refresh token
   ([R3](research.md#r3-single-renewal-per-refresh-token-fr-008-critical)); rejected results cached,
   network/5xx not cached and not clearing cookies. Explained in the task and tested directly
   (FR-035), as for a critical area.
3. **Route rules as data** (`decideRoute`) — one table for the proxy, unit-tested exhaustively; 006
   adds `/checkout`.
4. **`returnUrl`** via `safeReturnUrl` with decode-then-check ([R7](research.md#r7-returnurl-safety-fr-014)).
5. **URL is the product-list state**: zod with per-field `.catch()` defaults; canonical URLs;
   filters/sort/pagination re-render on the server.
6. **Forms**: shared zod schemas on client and in the Server Action; API field errors mapped onto
   fields; login errors always generic.
7. **API down**: the root layout catches a failed category load and renders an empty menu;
   `global-error.tsx` covers anything else thrown in the root layout.
8. **No client fetches**: Client Components get data as props from Server Components; mutations are
   Server Actions.

## Acceptance criteria → tests

| AC | Unit / component (Vitest) | E2E (Playwright) |
|---|---|---|
| 1 featured, EGP | home page render with MSW fixtures; `formatMoney` | browse.spec |
| 2 18 / 12 per page, URL state | `product-query` parse/serialize; products page, pagination, sort, filters | browse.spec (reload keeps results) |
| 3 `shoes` + 42 → 5 | query → API params | browse.spec (count equals API) |
| 4 categories, Shoes → 6 | category menu render | browse.spec |
| 5 colors, images, disabled L, max 1 | `variant-picker` with the seed-like fixture | product.spec |
| 6 unknown slug → 404 | product page calls `notFound()` on `productNotFound` | product.spec |
| 7 register logs in; duplicate email on field | `registerAction`, `register-form` | auth.spec |
| 8 Demo Customer; generic error | `loginAction`, `login-form` | auth.spec |
| 9 admin → `/admin`; customer → not allowed; visitor → login → back | `decideRoute`, proxy tests | protection.spec |
| 10 external `returnUrl` ignored | `safeReturnUrl` cases | protection.spec |
| 11 silent renewal; no token in JS | proxy renewal tests; cookie attributes | session.spec (delete `store_at`, reload; `document.cookie`) |
| 12 one refresh for parallel requests | `renewal.test.ts`, `proxy.test.ts` (MSW call count) | — |
| 13 logout clears and calls API; Back | `logoutAction` (API failure still clears) | session.spec |
| 14 no browser request to the API host | — | every spec (afterEach network assertion) |

## Follow-ups

- Before deploying (not this feature): confirm MonsterASP offers Node 22+ and enable HTTPS.

## Complexity Tracking

None. (Secure cookies only over HTTPS is constitution III as of 1.8.3.)
