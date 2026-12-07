# Implementation Plan: Frontend Admin — Dashboard, Catalog Management & Orders

**Branch**: `feat/007-frontend-admin` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-frontend-admin/spec.md`

**Tracking**: GitHub issue #11 (005, 006 and this, its last feature). Commits
`<type> #F007-T0xx <summary>`, one task per commit, each committed only after a green run; commits
outside the task list use `#F007`. The PR into `develop` includes `Closes #11`. Frontend only: no
file under `backend/` changes.

## Summary

Build the admin area under `/admin` on top of the 005/006 store: a dashboard with a Cairo date
range, product management (list, create, edit, activate), variants with concurrency-safe stock
editing, image upload and ordering, categories, and order fulfilment. Pages are server-rendered and
dynamic; every write is a Server Action through the 005 API client, except image uploads, which go
through a size- and origin-checked Route Handler so the global Server Actions body limit stays
small. All changes revalidate the layout so lists, counts and the store follow. No backend change,
no new npm package.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict) on Node.js 24 LTS; React 19.3.1; Next.js 16.4.6
(App Router) — unchanged

**Primary Dependencies**: unchanged (next, react, zod, react-hook-form, @hookform/resolvers,
lucide-react, radix-ui, shadcn/ui). Two more generated shadcn components, `textarea` and `table`
(no package dependencies). **No new npm package.**

**Storage**: none; all data via the 004 admin API

**Testing**: Vitest 5.1.2 + Testing Library + MSW 3.0.8 (stateful admin fake), Route Handler tests
in the node environment; Playwright 1.65.1 on a freshly reset `OnlineStore_E2E` (006 setup)

**Target Platform**: unchanged (Node.js site; desktop and tablet first for admin, usable on phones)

**Project Type**: web application (frontend only; consumes the 004 admin API)

**Performance Goals**: admin pages render in under 1 s locally; create → visible product in under
3 minutes for a person (SC-002)

**Constraints**: browser never contacts the API host; no token readable by scripts; admin stock
edits never overwrite an unseen change (SC-003); uploads ≤ 5 MiB, refused before the body is read
when larger; Server Actions body limit unchanged (1 MB); no customer data logged; no backend change

**Scale/Scope**: 7 pages + 1 layout + 1 Route Handler; 12 Server Actions; 19 admin API calls
(lookups, products ×5, variants ×3, images ×3, categories ×3, orders ×3, dashboard); ~25 components

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Status | How |
|---|---|---|
| III. BFF: tokens only in httpOnly cookies, forwarded from the server | ✅ | 005 client for every call, including the upload's forward ([R4](research.md#r4-api-client-multipart-and-admin-reads), [R5](research.md#r5-image-upload-through-a-route-handler-developer-decision-critical)) |
| III. Browser never calls the API (except images) | ✅ | Server Actions and the store's own upload route; images via `/_next/image`; e2e network guard on every admin spec |
| III. Inputs validated | ✅ | same zod schema in form and action; upload route checks origin, length, type and fields |
| III. Role-based authorization on admin endpoints | ✅ (API) | API enforces Admin; proxy/layout checks are UX only (005 FR-016) |
| IV. Inventory & concurrency | ✅ | stock save sends the version token; `stockChanged` needs an explicit re-apply ([R8](research.md#r8-stock-conflict-developer-decision-refined-by-the-contract)) |
| V. Dates UTC → Cairo; snapshots | ✅ | Cairo range ↔ UTC ([R2](research.md#r2-date-ranges-spec-fixes-2-and-3)); order items from snapshots |
| Business: statuses, cancel returns stock, low-stock threshold, featured | ✅ | buttons only from `allowedNextStatuses`; threshold is the API's; featured in the product form |
| Frontend: Server Components pages, Client Components for interaction | ✅ | forms, dialogs, pickers are `'use client'` |
| Frontend: middleware protects `/admin` | ✅ | 005 proxy rules, unchanged; layout re-checks |
| Logging & data: no PII / payloads logged | ✅ | no logging of customer data or upload contents ([R5](research.md#r5-image-upload-through-a-route-handler-developer-decision-critical)) |
| Workflow: frontend/backend separation | ✅ | only `frontend/` and `specs/007-*` change |
| Workflow: `#F007-T0xx`; `Closes #11` (1.8.1: last feature of the issue) | ✅ | Tracking above |
| Workflow: TypeScript strict, Node 24, coverage 80% | ✅ | unchanged config; [R14](research.md#r14-tests-and-e2e-isolation) |
| Workflow: approved dependencies only | ✅ | no new package ([R12](research.md#r12-ui-components-and-dependencies)) |
| Workflow: local DB only | ✅ | e2e on `OnlineStore_E2E` (006 reset guard) |
| AI-assisted critical areas (stock, order transitions) | ✅ | stock conflict flow and status buttons explained in their tasks and tested per outcome |

**Post-design re-check (after Phase 1)**: all ✅; no deviations.

## Project Structure

### Documentation (this feature)

```text
specs/007-frontend-admin/
├── plan.md  research.md  data-model.md  quickstart.md
├── contracts/ routes.md  server-actions.md  upload.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (under `frontend/`; N = new, C = changed)

```text
frontend/
├── src/
│   ├── app/admin/
│   │   ├── layout.tsx                         N  session check, "Admin area", nav
│   │   ├── page.tsx                           C  dashboard (replaces the 005 placeholder)
│   │   ├── products/page.tsx  products/new/page.tsx  products/[id]/page.tsx        N
│   │   ├── products/[id]/images/upload/route.ts                                     N
│   │   ├── categories/page.tsx                N
│   │   └── orders/page.tsx  orders/[id]/page.tsx                                    N
│   ├── lib/
│   │   ├── api/client.ts                      C  optional formData body
│   │   ├── api/error-messages.ts              C  004 codes
│   │   ├── api/admin/ types.ts lookups.ts products.ts variants.ts images.ts categories.ts orders.ts dashboard.ts   N
│   │   └── admin/
│   │       ├── action-result.ts  cairo-dates.ts  slugify.ts  id.ts               N (pure)
│   │       ├── dashboard/ range.ts                                               N
│   │       ├── products/ schema.ts  list-query.ts  actions.ts                     N
│   │       ├── variants/ schema.ts  actions.ts                                    N
│   │       ├── images/ schema.ts  upload.ts (pure checks)  actions.ts             N
│   │       ├── categories/ schema.ts  actions.ts                                  N
│   │       └── orders/ list-query.ts  status-actions.ts (labels)  actions.ts      N
│   └── components/
│       ├── ui/ textarea.tsx  table.tsx        N  generated (excluded from coverage)
│       └── admin/
│           ├── admin-nav.tsx  date-range-form.tsx  pagination.tsx  notice.tsx    N
│           ├── dashboard/ stats-cards.tsx  best-sellers.tsx  low-stock-list.tsx  N
│           ├── products/ product-filters.tsx  product-table.tsx  product-form.tsx  status-panel.tsx   N
│           ├── variants/ variants-table.tsx  stock-editor.tsx  add-variant-form.tsx  delete-variant-button.tsx   N
│           ├── images/ image-grid.tsx  image-card.tsx  image-upload-form.tsx     N
│           ├── categories/ category-tree.tsx  category-form.tsx  rename-category.tsx  delete-category-button.tsx   N
│           └── orders/ order-filters.tsx  order-table.tsx  admin-order-details.tsx  status-buttons.tsx   N
├── tests/                                     mirrors src/; msw/admin.ts N; fixtures/admin.ts N
└── e2e/
    ├── fixtures.ts                            C  admin helpers (unique names, test files, API setup)
    └── admin-dashboard.spec.ts  admin-products.spec.ts  admin-images.spec.ts
        admin-categories.spec.ts  admin-orders.spec.ts                            N
```

**Structure Decision**: the 005/006 convention — `src/lib/api/` for server-only API modules,
`src/lib/<domain>/` for actions, schemas and pure helpers, `src/components/<domain>/` for UI, tests
mirroring `src/` — with an `admin` domain level ([R3](research.md#r3-structure-developer-feature-folders-the-same-way-005006-organize-theirs)).
The plan input's `src/features/admin/…` example is not what 005/006 do, so the existing convention
wins.

## Key design points

1. **Upload Route Handler** ([R5](research.md#r5-image-upload-through-a-route-handler-developer-decision-critical),
   [contracts/upload.md](contracts/upload.md)): origin check, `Content-Length` checked before the
   body is read, then form checks, then forward with the 005 client. No Server Actions limit
   change; the proxy's 10 MB buffer fits, no config change.
2. **One result type** for actions and the upload route; per-action error tables
   ([contracts/server-actions.md](contracts/server-actions.md)); raw codes never reach the UI.
3. **Stock conflict** from the `stockChanged` details; re-apply only by choice
   ([R8](research.md#r8-stock-conflict-developer-decision-refined-by-the-contract)).
4. **Deactivation notices** from a product read before and after a delete ([R7](research.md#r7-mutations-and-refresh-developer-decision)).
5. **Slug preview** mirrors the backend `SlugRules` ([R10](research.md#r10-slug-preview)); edit
   always sends the current slug ([R1](research.md#r1-slug-on-edit-spec-fix-1)).
6. **Cairo date ranges** via `Intl`, DST-tested ([R2](research.md#r2-date-ranges-spec-fixes-2-and-3)).
7. **URL state** with per-field fallbacks ([R11](research.md#r11-list-pages-and-search-params)).
8. **Low-stock link** to the product list searched by SKU (spec Assumptions).

## Regression impact (005/006 behaviour that changes)

| Area | Change | Guarded by |
|---|---|---|
| `/admin` page | placeholder → dashboard; "Admin area" heading moves to the layout | `admin-page` test rewritten; `protection.spec` unchanged and passing |
| `apiFetch` | optional `formData` body | existing client tests + new cases |
| `friendlyMessage` | 004 codes added | error-messages test |
| E2E fixtures | admin helpers added | 005/006 specs in the same run |

## Acceptance criteria → tests

| AC | Unit / component / route (Vitest) | E2E (Playwright) |
|---|---|---|
| 1 dashboard matches API | dashboard page with MSW; range parsing | admin-dashboard.spec (compares with the API from Node) |
| 2 customer not allowed; visitor → login | layout session check; 005 route rules | admin-dashboard.spec |
| 3 list active+inactive, SKU search, low stock | list query parsing; table | admin-products.spec |
| 4 create inactive → missing → activate → in store | product form, status panel (`productNotReady`) | admin-products.spec |
| 5 bad type / > 5 MB refused | upload checks (browser) + route (length, type, origin, `invalidImage`) | admin-images.spec |
| 6 stock conflict re-apply | stock editor both choices; `updateStockAction` | admin-products.spec (purchase via API) |
| 7 variant in use / unused deleted | delete action and notices | admin-products.spec |
| 8 main / order / delete / deactivated | image actions, grid | admin-images.spec |
| 9 men-hoodies, parents, in use, rename | slugify; category form and actions | admin-categories.spec |
| 10 Pending→…→Delivered; cancel returns stock | status buttons per status; action | admin-orders.spec (orders placed via API by new customers) |
| 11 Cairo dates, EGP | cairo-dates tests; pages use 005 helpers | every admin spec |
| 12 no browser → API; no token | — | network guard in every spec; `document.cookie` check |
| 13 005/006 still pass | full Vitest suite | full e2e run |

## Phases (for /speckit-tasks)

Setup & layout → Dashboard (US1) → Products & variants (US2) → Images (US3) → Categories (US4)
→ Orders (US5) → Polish (coverage, full e2e, quickstart, security review). Stop and report after
each phase.

## Complexity Tracking

None.
