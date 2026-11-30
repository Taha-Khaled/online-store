# Implementation Plan: Frontend Shopping — Cart, Checkout & Customer Orders

**Branch**: `feat/006-frontend-shopping` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-frontend-shopping/spec.md`

**Tracking**: GitHub issue #11 (shared with 005, 007). Commits `<type> #F006-T0xx <summary>`, one
task per commit, tests green at every commit; commits outside the task list use `#F006`. The PR
into `develop` includes `Refs #11` (constitution 1.8.1). Frontend only: no file under `backend/`
changes.

## Summary

Add shopping to the 005 store. Visitors keep a guest cart in `localStorage` (zod-normalized,
`useSyncExternalStore`, cross-tab via `storage` events); the store's server resolves it for display
through a Server Action that loads public product details. Customers use the 003 server cart
through Server Actions. Login and register merge the guest cart on the server with the new access
token, then pass the outcome across the existing `redirect()` in a 60-second, token-free flash
cookie that a root-layout client component reads, acts on (clear the guest cart only on success,
show adjustments) and deletes. Checkout, the confirmation, the orders list and details, and cancel
are server-rendered pages with Server Actions; every change revalidates the root layout so the
header count stays right. E2E runs start from a freshly dropped `OnlineStore_E2E`. No backend
change, no new package (one generated shadcn component).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node.js 24 LTS; React 19.3.1; Next.js 16.4.6
(App Router) — unchanged from 005

**Primary Dependencies**: unchanged from 005 (next, react, zod 4.6.7, react-hook-form 7.92.0,
@hookform/resolvers, lucide-react, radix-ui, shadcn/ui). New generated shadcn component
`alert-dialog` (uses `radix-ui`, already approved). **No new npm package.**

**Storage**: browser `localStorage` key `store_guest_cart_v1` (guest cart); flash cookie
`store_merge_result` (60 s); session cookies unchanged (005). Server cart and orders live in the
API.

**Testing**: Vitest 5.1.2 + Testing Library + MSW 3.0.8 (fake API, jsdom `localStorage`);
Playwright 1.65.1 against the local API with `OnlineStore_E2E` dropped before every run via
`sqlcmd` (ODBC 17, already installed) — [research R12](research.md#r12-end-to-end-database-reset-fr-038)

**Target Platform**: unchanged (Node.js site, modern browsers; local dev on Windows)

**Project Type**: web application (frontend only; consumes the 003 API, and the 004 admin API in
one e2e test)

**Performance Goals**: cart, checkout and order pages render server-side in under 1 s locally; the
guest cart resolves in one Server Action call (≤ 30 parallel product reads); product page → placed
order under 3 minutes for a user (SC-002)

**Constraints**: browser never contacts the API host; no token readable by browser scripts; guest
data never trusted for prices or availability; shipping fee never hard-coded; header counts units;
no backend files changed; no new dependency

**Scale/Scope**: 4 new routes (`/cart`, `/checkout`, `/account/orders`, `/account/orders/[id]`),
2 changed (`/products/[slug]`, `/account`), 7 new Server Actions + 2 extended, ~16 new components,
10 API endpoints added (cart ×6 incl. merge, orders ×4) + 2 admin endpoints in e2e only

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Status | How |
|---|---|---|
| III. BFF: JWT only in httpOnly cookies, forwarded from the server | ✅ | session cookies unchanged; the merge uses the new token server-side (`accessToken` option); the flash cookie holds no token or secret ([R4](research.md#r4-merge-on-loginregister-the-redirect-problem-critical-design)) |
| III. Browser never calls the API (except images) | ✅ | guest resolving, cart, merge, checkout and cancel are Server Actions; AC 7's admin change runs in Node, not the browser ([R13](research.md#r13-ac-7-without-sql)); e2e network guard on every spec |
| III. Secrets never committed | ✅ | e2e passwords and connection from environment variables (005) |
| III. Inputs validated | ✅ | zod on every Server Action input, URL id and page ([contracts/server-actions.md](contracts/server-actions.md)) |
| IV. No overselling | ✅ (backend) | frontend never decides stock; checkout result handling only; `cartChanged` shown per item |
| V. Dates UTC → Cairo; order snapshots | ✅ | `formatCairoDate` (005); order items rendered from the snapshot fields only |
| Business: COD only, max 5 per variant, customer cancels Pending only, shipping from config | ✅ | "cash on delivery" stated; caps at 5 in the guest store; cancel shown only on `canCancel`; fee only from the API |
| Frontend: Server Components for pages, Client Components for interaction | ✅ | pages server-rendered; store, steppers, forms, dialogs are `'use client'` |
| Frontend: all API calls through server code | ✅ | `lib/api/cart.ts`, `lib/api/orders.ts` (`server-only`) via `apiFetch` |
| Frontend: guest cart in localStorage, merged on login | ✅ | [R1](research.md#r1-guest-cart-store-browser), [R4](research.md#r4-merge-on-loginregister-the-redirect-problem-critical-design) |
| Frontend: middleware protects `/admin`, `/account`, `/checkout` | ✅ | `/checkout` added to `decideRoute` ([R7](research.md#r7-route-rules)) |
| Workflow: frontend/backend separation | ✅ | only `frontend/` and `specs/006-*` change |
| Workflow: work items `#F006-T0xx`; `Refs #11` | ✅ | Tracking above |
| Workflow: TypeScript strict; Node.js 24 | ✅ | unchanged config |
| Workflow: coverage 80% lines/branches (Vitest) | ✅ | [R14](research.md#r14-tests) |
| Workflow: approved dependencies only | ✅ | no new package; `alert-dialog` is generated shadcn code on `radix-ui` |
| Workflow: local DB only; other DBs need approval | ✅ | reset script refuses any database other than `OnlineStore_E2E` |
| AI-assisted critical areas (stock, checkout, order transitions) | ✅ | no such logic in the frontend; the checkout/cancel result handling is explained in its task and tested per result code |

**Post-design re-check (after Phase 1)**: all ✅; no deviations.

## Project Structure

### Documentation (this feature)

```text
specs/006-frontend-shopping/
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── server-actions.md   # inputs, API calls, results, messages
│   ├── routes.md           # pages, route rules, header slot
│   └── browser-state.md    # guest cart store, merge flash cookie
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (under `frontend/`; N = new, C = changed)

```text
frontend/
├── playwright.config.ts                         C  API webServer runs reset-database first
├── src/
│   ├── proxy.ts                                 —  unchanged (uses decideRoute)
│   ├── app/
│   │   ├── layout.tsx                           C  cart slot data, MergeResultNotice
│   │   ├── (store)/products/[slug]/page.tsx     C  passes cart mode to ProductView
│   │   ├── (store)/cart/page.tsx                N
│   │   ├── checkout/page.tsx                    N
│   │   ├── account/page.tsx                     C  link to orders
│   │   ├── account/orders/page.tsx              N
│   │   └── account/orders/[id]/page.tsx         N
│   ├── lib/
│   │   ├── api/  client.ts C (accessToken)  types.ts C  error-messages.ts C  cart.ts N  orders.ts N
│   │   ├── auth/ actions.ts C (merge + flash cookie)  route-rules.ts C  merge-cookie.ts N
│   │   ├── cart/ guest-lines.ts N (schema, normalize, add/set/remove; pure)
│   │   │         guest-cart-store.ts N (client)  line-status.ts N  cart-view.ts N
│   │   │         guest-actions.ts N (resolver)  actions.ts N (customer cart)
│   │   ├── orders/ actions.ts N  status.ts N  order-id.ts N
│   │   └── validation/ checkout-schema.ts N  auth-schemas.ts C (export phone rule)
│   └── components/
│       ├── ui/alert-dialog.tsx                  N  generated (excluded from coverage)
│       ├── layout/ site-header.tsx C  cart-slot.tsx C  guest-cart-count.tsx N  merge-result-notice.tsx N
│       ├── product/ product-view.tsx C  add-to-cart.tsx N
│       ├── auth/ login-form.tsx C  register-form.tsx C  (send guestCart)
│       ├── cart/ cart-lines.tsx N  cart-line.tsx N  cart-summary.tsx N  guest-cart-view.tsx N
│       │         customer-cart-view.tsx N  clear-cart-button.tsx N  cart-notice.tsx N
│       ├── checkout/ checkout-form.tsx N  changed-items.tsx N
│       └── orders/ order-list.tsx N  order-details.tsx N  order-status-badge.tsx N  cancel-order-button.tsx N
├── tests/                                       mirrors src/; msw/handlers.ts C; fixtures/cart.ts N, orders.ts N
└── e2e/
    ├── reset-database.ts                        N  guard + sqlcmd drop
    ├── fixtures.ts                              C  registerNewCustomer, adminApi (Node-side)
    └── cart.spec.ts  merge.spec.ts  checkout.spec.ts  orders.spec.ts  admin-no-cart.spec.ts   N
```

**Structure Decision**: the 005 layout (`app/` routes, `lib/` server logic and pure helpers,
`components/` UI, `tests/` mirroring `src/`, `e2e/`). New domain folders `lib/cart`, `lib/orders`,
`components/cart`, `components/checkout`, `components/orders`. `/cart` sits in the `(store)` group;
`/checkout` is top-level like `/account`. Pure logic (normalization, add rules, status, view
mapping, cookie encoding, id parsing) is separate from the client store and the actions so it is
unit-tested without React or Next.

## Key design points

1. **Guest cart store** ([R1](research.md#r1-guest-cart-store-browser)): pure line functions +
   a thin client store with a cached snapshot, `storage`-event sync and an in-memory fallback.
2. **Server-side guest resolver** ([R2](research.md#r2-guest-cart-resolver-server-action)) and
   **one cart view** ([R3](research.md#r3-one-view-model-for-both-carts)): both carts render
   through `CartLines`; status rules in one function.
3. **Merge across the redirect** ([R4](research.md#r4-merge-on-loginregister-the-redirect-problem-critical-design)):
   merge with the fresh token, flash cookie, client reader on pathname change; clear only on
   `ok: true`. Admin or empty → nothing. Explained in its task and tested per case (ok,
   adjustments, failed, admin, empty, invalid guest data, oversized summary).
4. **One refresh mechanism** ([R5](research.md#r5-refreshing-server-rendered-parts-after-a-change)):
   `revalidatePath('/', 'layout')` in every mutating action.
5. **One redirect-message mechanism** ([R8](research.md#r8-messages-after-a-redirect-to-cart)):
   `/cart?notice=`.
6. **Checkout result table** ([R9](research.md#r9-customer-cart-and-order-actions)): every API
   result has one tested outcome; double submit blocked by pending state + a ref.
7. **E2E isolation** ([R12](research.md#r12-end-to-end-database-reset-fr-038),
   [R13](research.md#r13-ac-7-without-sql)): reset before the API starts; new customer per
   order-changing test; admin data change from Node.

## Regression impact (005 behaviour that changes)

| Area | Change | Guarded by |
|---|---|---|
| `loginAction` / `registerAction` | may merge and set a flash cookie before the same redirect | existing action tests + new merge cases; login errors unchanged |
| `apiFetch` | optional `accessToken` overrides the cookie | existing client tests + override test |
| `decideRoute` | `/checkout`, `/cart` rows | exhaustive table test |
| Header / layout | cart slot renders count or nothing (admin); layout calls `GET /api/cart` for customers (errors ignored) | `site-header`, `layout` tests |
| Product page | add-to-cart replaces the reserved slot | `product-view`, `product-page` tests |
| `/account` | link replaces the placeholder text | `account-page` test |
| E2E | database dropped every run; DB name must be exactly `OnlineStore_E2E` | 005 specs run unchanged in the same run |

## Acceptance criteria → tests

| AC | Unit / component (Vitest) | E2E (Playwright) |
|---|---|---|
| 1 White/S ×2 → 2, subtotal 600, shipping note | `guest-lines` add; resolver mapping; `guest-cart-view`; `guest-cart-count` | cart.spec |
| 2 reload, second tab | store: persistence, `storage` event | cart.spec (two pages, one context) |
| 3 Black/M twice → 1 + message | `addGuestLine` `atLimit`; `add-to-cart` message | cart.spec |
| 4 login merges, storage cleared, same count | `loginAction` merge cases; `merge-cookie`; `merge-result-notice` | merge.spec |
| 5 `/checkout` → login → back, merged | `decideRoute`; checkout page redirects | checkout.spec |
| 6 checkout White/S ×2 → ORD > 0008, 650, cart 0 | `placeOrderAction` success; confirmation page | checkout.spec |
| 7 changed line → listed, no order | `placeOrderAction` `cartChanged` matching; `changed-items` | checkout.spec (admin API sets stock 0) |
| 8 orders newest first, Cairo dates, details | orders pages with MSW fixtures | orders.spec |
| 9 cancel Pending; Confirmed no button | `cancelOrderAction` results; `cancel-order-button`; details page `canCancel` | orders.spec (new customer; demo ORD-0006) |
| 10 admin: no cart icon, no add-to-cart | `cart-slot`, `product-view` with mode `none` | admin-no-cart.spec |
| 11 empty cart `/checkout` → `/cart` + message | checkout page redirect; `cart-notice` | checkout.spec |
| 12 no browser → API; no token in JS | flash cookie content test (no token) | every spec (network guard); merge.spec `document.cookie` |

## Complexity Tracking

None.
