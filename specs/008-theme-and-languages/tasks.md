---

description: "Task list for 008-theme-and-languages: Light/Dark Theme and Arabic/English"
---

# Tasks: Light/Dark Theme and Arabic/English

**Input**: Design documents from `/specs/008-theme-and-languages/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/ui.md](contracts/ui.md), [quickstart.md](quickstart.md)

**Tests**: Required (developer's rules; constitution frontend coverage: 80% lines and branches on
changed code, excluding `src/components/ui/**`, config files and type-only files). As in 005–007,
**each task includes its own tests** (Vitest under `frontend/tests/` mirroring `src/`, MSW for the
API). Existing tests asserting English text stay valid through the English default provider
([R5](research.md#r5-client-components)); a task that changes existing behaviour updates the
affected tests in the same task. Playwright specs are separate tasks at the end of each story.

**Work items**: each task ID is the work item, written `#F008-<task>` (e.g.
`feat #F008-T009 add the language switch`). Exactly one task per commit, committed only after a
green run (tests, typecheck, lint). Commits outside this list use `#F008`. The PR into `main`
includes `Closes #17`. `tasks.md` `[X]` marks are committed once at the end (`docs #F008 ...`).

**Process**: phases follow the spec's priorities. **Stop and report after each phase.**

**Rules for every task**: no new npm package; nothing under `backend/` changes; Server Components
read text with `getI18n()`, Client Components with `useT()`/`useI18n()`; no hard-coded interface
text left in a touched file; physical spacing/position utilities in touched files become logical
ones ([R6](research.md#r6-right-to-left-layout)); admin-entered data (product, category, color,
size, customer names) is rendered as-is (FR-011); English wording stays as today unless a task says
otherwise; Arabic is everyday Egyptian Arabic without diacritics; Run Vitest from PowerShell.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Paths are under `frontend/` unless stated otherwise

---

## Phase 1: Setup

**Purpose**: Allow the feature under the constitution.

- [X] T001 Amend Project Context in `.specify/memory/constitution.md` per [R13](research.md#r13-constitution-amendment): English and Arabic (RTL) for the storefront and admin; version 1.8.3 → 1.9.0; Last Amended 2026-12-29 (docs; no tests)

---

## Phase 2: Foundational (blocks every story)

**Purpose**: The i18n core, wired into the root layout, with English output unchanged.

- [X] T002 [P] Create `src/i18n/config.ts` per [contracts/ui.md](contracts/ui.md) (`LOCALES`, `parseLocale`, `localeFromAcceptLanguage`, `dir`, `localeCookie`, `LANGUAGE_NAMES`) for the `locale` cookie in [data-model.md](data-model.md) (Cookie `locale`.Values, .Lifetime, .Absent); tests in `tests/i18n/config.test.ts` (q-ranking, order ties, `ar-EG`, unknown/empty header, invalid cookie values)
- [X] T003 [P] Create `src/i18n/format.ts` (`createI18n`, `interpolate`, `interpolateNodes`, `plural`, money/number/date per [data-model.md](data-model.md) Formatting table, [R3](research.md#r3-formatting-money-numbers-dates-plurals)) and add an optional `locale` (default `en`) to `src/lib/format/money.ts` and `src/lib/format/date.ts`; tests in `tests/i18n/format.test.ts` and the existing format tests (EGP both locales, Latin digits in Arabic, Cairo time zone, Arabic plurals for 0/1/2/3/11/100, missing form → `other`, unknown placeholder kept)
- [X] T004 Create the dictionaries `src/i18n/dictionaries/en.ts`, `ar.ts`, `admin-en.ts`, `admin-ar.ts` with the shared sections (`meta`, `common`, `header`, `footer`, `errors`, `validation`) per [data-model.md](data-model.md) Dictionary rules, `ar` typed as `Dictionary`; parity test `tests/i18n/dictionaries.test.ts` (same keys, no empty values, same placeholders, plural objects have `one` and `other`)
- [X] T005 Create `src/i18n/server.ts` (`getLocale`, `getDictionary`, `getI18n`, cached, cookie → Accept-Language → `en`), `src/i18n/client.tsx` (`I18nProvider`, `useI18n`, `useT`, `useLocale`, English default) and `src/i18n/browser.ts` (`browserLocale`) per [contracts/ui.md](contracts/ui.md); tests in `tests/i18n/server.test.ts`, `client.test.tsx`, `browser.test.ts`
- [X] T006 Wire `src/app/layout.tsx`: `lang`/`dir` on `<html>`, Cairo font for Arabic ([R11](research.md#r11-fonts)), `I18nProvider` with the active dictionary only, `generateMetadata` title/description from `t.meta`; test the layout's attributes for both locales in `tests/app/layout.test.tsx`
- [X] T007 Change `src/lib/api/error-messages.ts` to `friendlyMessage(code, t)` reading `t.errors` ([R4](research.md#r4-api-error-messages-and-server-actions)); move every message into `errors` in both dictionaries; update every caller (actions, error components) to pass the visitor's dictionary; tests in `tests/lib/api/error-messages.test.ts` (every known code in both languages, unknown → generic, server text never returned)
- [X] T008 Turn `src/lib/validation/auth-schemas.ts` and `checkout-schema.ts` into factories built from `t.validation` ([R7](research.md#r7-form-validation-messages)); update `login-form`, `register-form`, `checkout-form` and `src/lib/auth/actions.ts`, `src/lib/orders/actions.ts` to build them with the visitor's language; update the schema and action tests, plus an Arabic message case each

**Checkpoint**: English site identical to today; `tsc`, lint and the full Vitest suite green.

---

## Phase 3: User Story 1 — Shop in Arabic (P1) 🎯 MVP

**Goal**: The whole storefront, auth, checkout and account path in Arabic, RTL, remembered.

**Independent test**: switch to العربية, walk catalog → product → cart → login → checkout → order
details: no English interface text, mirrored layout, Arabic prices and dates (quickstart steps 2–3, 5).

- [X] T009 [US1] Create `src/components/layout/language-switch.tsx` per [contracts/ui.md](contracts/ui.md) Header controls ([R9](research.md#r9-switching-language)) writing the `locale` cookie ([data-model.md](data-model.md) Cookie `locale`.Written by) and place it in `src/components/layout/site-header.tsx`; tests in `tests/components/layout/language-switch.test.tsx` (label in the other language with `lang`, cookie string, `router.refresh` in a transition, pending state)
- [X] T010 [US1] Translate the shared layout: `site-header`, `site-footer`, `account-menu`, `cart-link`, `cart-slot`, `guest-cart-count`, `category-menu`, `search-box`, `merge-result-notice`, `error-message` in `src/components/layout/`; logical utilities; header tests updated plus Arabic renders
- [X] T011 [P] [US1] Translate the catalog: `src/app/(store)/page.tsx`, `src/app/(store)/products/page.tsx` (metadata too) and `src/components/catalog/*` (results count with plurals, filters, sort, pagination with direction-aware arrows, empty results); tests updated plus Arabic cases
- [X] T012 [P] [US1] Translate the product page: `src/app/(store)/products/[slug]/page.tsx` (metadata) and `src/components/product/*` (add to cart, stock and quantity messages, gallery labels); tests updated plus Arabic cases
- [X] T013 [P] [US1] Translate the cart: `src/app/(store)/cart/page.tsx`, `src/components/cart/*`, messages in `src/lib/cart/actions.ts` and `src/lib/cart/guest-actions.ts`, notices in `src/lib/cart/*`; tests updated plus Arabic cases (item count plural, notices)
- [X] T014 [P] [US1] Translate auth: `src/app/(auth)/login/page.tsx`, `register/page.tsx` (metadata) and `src/components/auth/*`; tests updated plus Arabic cases
- [X] T015 [P] [US1] Translate checkout: `src/app/checkout/page.tsx` and `src/components/checkout/*` (changed-items notice, summary); tests updated plus Arabic cases
- [X] T016 [P] [US1] Translate the account and orders: `src/app/account/**` and `src/components/orders/*` (order status labels from the dictionary, cancel dialog, dates and totals in the active locale, `<bdi>` around order numbers); tests updated plus Arabic cases
- [X] T017 [US1] Translate the error pages: `src/app/error.tsx`, `src/app/not-found.tsx`, `src/app/not-allowed/page.tsx`, and `src/app/global-error.tsx` with `browserLocale()` and its own `lang`/`dir` ([R10](research.md#r10-pages-outside-the-root-layout)); tests updated plus Arabic cases
- [X] T018 [US1] RTL pass over the storefront ([R6](research.md#r6-right-to-left-layout)): drawers open from the start side (`src/components/catalog/filter-drawer.tsx`, the header menu), `rtl:rotate-180` on directional icons, `<bdi>` around names, SKUs, phones and emails (FR-012), any remaining physical utilities; tests for the drawer side and `<bdi>` usage
- [X] T019 [US1] Playwright `e2e/i18n.spec.ts`: Arabic by switch and by `Accept-Language`, persistence across navigation and a new context with the cookie, `html[dir=rtl]`, full purchase path with no English UI words in header, main and footer regions (SC-001), an Arabic error message

**Checkpoint**: US1 independently shippable.

---

## Phase 4: User Story 2 — Manage the store in Arabic (P2)

**Goal**: Every admin page, form, table, dialog and message in Arabic, RTL.

**Independent test**: as admin in Arabic, create a product, add an image, rename a category, change
an order's status (quickstart step 4).

- [ ] T020 [US2] Fill the admin dictionary sections in `src/i18n/dictionaries/admin-en.ts` / `admin-ar.ts` and translate `src/app/admin/layout.tsx` and the shared admin components (`admin-nav`, `date-range-form`, `native-select`, `notice`, `pagination`, `stacked-table`) plus `src/lib/admin/action-result.ts`; tests updated plus Arabic cases
- [ ] T021 [P] [US2] Translate the dashboard: `src/app/admin/page.tsx`, `src/components/admin/dashboard/*`, `src/lib/admin/dashboard/range.ts` messages (figures via the locale's number/money formatting); tests updated plus Arabic cases
- [ ] T022 [P] [US2] Translate products and variants: `src/app/admin/products/**` (except images upload), `src/components/admin/products/*`, `src/components/admin/variants/*`, schema factories in `src/lib/admin/products/schema.ts` and `src/lib/admin/variants/schema.ts`, messages in their `actions.ts` (stock conflict dialog included); tests updated plus Arabic cases
- [ ] T023 [P] [US2] Translate images: `src/components/admin/images/*`, `src/lib/admin/images/schema.ts`, `upload.ts`, `actions.ts` and the upload route's user-facing errors in `src/app/admin/products/[id]/images/upload/route.ts`; tests updated plus Arabic cases
- [ ] T024 [P] [US2] Translate categories: `src/app/admin/categories/page.tsx`, `src/components/admin/categories/*`, `src/lib/admin/categories/schema.ts` and `actions.ts`; tests updated plus Arabic cases
- [ ] T025 [P] [US2] Translate admin orders: `src/app/admin/orders/**`, `src/components/admin/orders/*` (status labels and buttons, filters, dates), `src/lib/admin/orders/actions.ts`; tests updated plus Arabic cases
- [ ] T026 [US2] Playwright `e2e/i18n-admin.spec.ts`: Arabic admin path (dashboard → product edit → image upload → category rename → order status change) with no English UI words outside admin-entered data (SC-001)

**Checkpoint**: US1 + US2 shippable.

---

## Phase 5: User Story 3 — Light or dark theme (P3)

**Goal**: A remembered light/dark choice with no flash; device setting by default.

**Independent test**: device in dark mode → site dark; switch to light, reload and navigate → stays
light, no flash (quickstart step 6).

- [ ] T027 [P] [US3] Create `src/lib/theme.ts` per [contracts/ui.md](contracts/ui.md) for the `theme` cookie in [data-model.md](data-model.md) (Cookie `theme`.Values, .Lifetime, .Absent); tests in `tests/lib/theme.test.ts` (parse, cookie string, the head script adds `dark` only when the media query matches and never throws)
- [ ] T028 [US3] Create `src/components/layout/theme-toggle.tsx` ([R8](research.md#r8-theme): class-driven state, `aria-pressed`, translated `aria-label`) in `site-header.tsx`; in `src/app/layout.tsx` render `dark` from the cookie and the head script when there is none, `suppressHydrationWarning`; tests in `tests/components/layout/theme-toggle.test.tsx` and the layout test
- [ ] T029 [US3] Playwright `e2e/theme.spec.ts`: `colorScheme: 'dark'` context starts dark; toggle → light persists over 20 loads with the class present at `DOMContentLoaded` (SC-004); both languages

**Checkpoint**: all stories done.

---

## Phase 6: Polish

- [ ] T030 Contrast review in both themes and languages (quickstart step 7, FR-017/SC-005); fix any token or badge colours in `src/app/globals.css` and the affected components; tests for any changed component
- [ ] T031 Full verification: `tsc`, lint, full Vitest with coverage (≥ 80% lines and branches on changed files, report the numbers), all Playwright specs; walk [quickstart.md](quickstart.md); fix gaps found

---

## Dependencies

- T001 → everything.
- T002, T003 in parallel → T004 → T005 → T006 → T007, T008.
- US1 (T009–T019) needs Phase 2. T011–T016 run in parallel after T010; T017, T018 after them; T019 last.
- US2 (T020–T026) needs Phase 2 and T009 (the switch lives in the shared header). T021–T025 in parallel after T020.
- US3 (T027–T029) needs only T006; it can run any time after Phase 2.
- Phase 6 after all stories.

## Parallel examples

- Phase 2: T002 ∥ T003.
- US1: after T010 → T011 ∥ T012 ∥ T013 ∥ T014 ∥ T015 ∥ T016.
- US2: after T020 → T021 ∥ T022 ∥ T023 ∥ T024 ∥ T025.
- US3: T027 ∥ any US1/US2 task.

## Implementation strategy

1. MVP: Phases 1–3 (storefront Arabic) — deployable on its own; admin stays English but works.
2. Add US2 (admin Arabic), then US3 (theme), each a deployable increment.
3. One PR for the whole feature into `main` (`Closes #17`), as the developer chose.
