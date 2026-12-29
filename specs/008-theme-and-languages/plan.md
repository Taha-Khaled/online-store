# Implementation Plan: Light/Dark Theme and Arabic/English

**Branch**: `feat/008-theme-and-languages` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-theme-and-languages/spec.md`

**Tracking**: GitHub issue #17. Commits `<type> #F008-T0xx <summary>`, one task per commit, each
committed only after a green run; commits outside the task list use `#F008`. The PR into `main`
includes `Closes #17`. Frontend only: no file under `backend/` changes.

## Summary

Add a theme toggle (light/dark) and an English/Arabic language switch to the shared header, used
by the storefront, account, auth, error and admin pages. Both choices live in first-party cookies
read by the root layout on the server, so the first paint already has the right `lang`, `dir`,
font and `dark` class; with no theme cookie a tiny head script follows the device setting before
paint. All interface text moves into two typed dictionaries (`en` is the source type, `ar` must
match it, so a missing key fails `tsc`); Server Components and Server Actions read the visitor's
dictionary on the server, Client Components get only that dictionary through a provider. Money,
numbers, dates and plurals go through `Intl` for the active locale. Layout direction uses logical
Tailwind utilities. No backend change, no new npm package.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (strict); React 19.3.1; Next.js 16.4.6 (App Router) —
unchanged. Runtime: the CI and hosting run Node 22 (`.nvmrc`), see Complexity Tracking.

**Primary Dependencies**: unchanged. `next/font/google` adds the Cairo typeface for Arabic (part of
`next`). **No new npm package.**

**Storage**: two browser cookies, `locale` and `theme` ([data-model.md](data-model.md)); no server
storage

**Testing**: Vitest 5.1.2 + Testing Library + MSW (existing); a dictionary parity test; Playwright
1.65.1 for an Arabic purchase path, an Arabic admin path and the theme flash check

**Target Platform**: unchanged (Node.js site behind IIS on MonsterASP)

**Project Type**: web application (frontend only)

**Performance Goals**: switching language or theme visible within 1 s (SC-003); no layout shift
from the font swap beyond the existing Geist behaviour

**Constraints**: no wrong-theme flash on any load (SC-004); only the active dictionary reaches the
browser; no server text shown to users (FR-008); page addresses unchanged (FR-005); no backend
change (FR-018)

**Scale/Scope**: ~20 pages + 2 layouts, ~120 components with text, ~6 zod schemas, 1 error-message
map (~35 codes); dictionaries of roughly 350 storefront and 250 admin entries per language

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Status | How |
|---|---|---|
| Project Context: "English only, LTR" | ⚠️ → ✅ | amended in this feature (T001): English and Arabic (RTL), storefront and admin; version 1.8.3 → 1.9.0 (MINOR: materially expanded scope) ([R13](research.md#r13-constitution-amendment)) |
| III. BFF: browser never calls the API | ✅ | no new API call; language and theme are cookies set by the store's own pages |
| III. Inputs validated | ✅ | cookie values are parsed against fixed lists, anything else is ignored ([R1](research.md#r1-where-the-choice-lives-and-the-default), [R8](research.md#r8-theme)) |
| III. No system text to users | ✅ | error text chosen by code from the dictionary; unknown codes → generic message ([R4](research.md#r4-api-error-messages-and-server-actions)) |
| V. Dates UTC → Cairo | ✅ | formatter keeps `Africa/Cairo` for both locales ([R3](research.md#r3-formatting-money-numbers-dates-plurals)) |
| Frontend: Server Components pages, Client Components for interaction | ✅ | dictionaries read on the server; only the two switches and existing interactive parts are client |
| Frontend: middleware protects `/admin`, `/account`, `/checkout` | ✅ | proxy unchanged |
| Workflow: frontend/backend separation | ✅ | only `frontend/`, `specs/008-*` and the constitution change |
| Workflow: `#F008-T0xx`, `Closes #17` | ✅ | Tracking above |
| Workflow: TypeScript strict, coverage 80% | ✅ | unchanged config; new modules and changed components tested ([R12](research.md#r12-tests)) |
| Workflow: approved dependencies only | ✅ | no new package; Cairo via `next/font` |
| Deployment: HTTPS both sites, design not tied to a shared domain | ✅ | cookies are first-party on the frontend domain only |

**Post-design re-check (after Phase 1)**: all ✅ once T001 amends Project Context.

## Project Structure

### Documentation (this feature)

```text
specs/008-theme-and-languages/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R13
├── data-model.md        # Phase 1: cookies, dictionary shape, formatting
├── quickstart.md        # Phase 1: how to verify
├── contracts/
│   └── ui.md            # Header controls, cookies, i18n module API
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (under `frontend/`; N = new, C = changed)

```text
src/
├── i18n/                                   N
│   ├── config.ts        locales, dir(), cookie strings, Accept-Language ranking (pure)
│   ├── format.ts        createI18n(): t, format(), plural(), money(), number(), date()
│   ├── server.ts        getLocale() (cookie → Accept-Language → en), getI18n()   server-only
│   ├── client.tsx       I18nProvider, useI18n(), useT(), useLocale()             'use client'
│   ├── browser.ts       browserLocale() for global-error
│   └── dictionaries/
│       ├── en.ts, ar.ts                storefront, auth, account, errors, validation, meta
│       └── admin-en.ts, admin-ar.ts    admin area (t.admin)
├── lib/
│   ├── theme.ts                            N  cookie, parseTheme, head script
│   ├── format/money.ts, date.ts            C  take a locale
│   ├── api/error-messages.ts               C  code → dictionary key
│   ├── validation/*.ts, admin/*/schema.ts  C  schema factories built from t.validation
│   └── */actions.ts                        C  messages from getI18n()
├── app/
│   ├── layout.tsx                          C  lang/dir/font/dark class, head script, provider
│   ├── global-error.tsx, error.tsx, not-found.tsx, not-allowed  C
│   ├── (store)/**, (auth)/**, account/**, checkout/**            C  text + generateMetadata
│   └── admin/**                                                   C  text
└── components/
    ├── layout/theme-toggle.tsx, language-switch.tsx   N
    ├── layout/site-header.tsx, admin header           C  host both switches
    └── **                                             C  text via t, logical spacing (ms/me/ps/pe/start/end)
tests/
├── i18n/*.test.ts                 N  config, format, server locale, dictionary parity
├── components/layout/*.test.tsx   N  theme toggle, language switch
├── **                             C  existing tests keep English through the default provider
└── e2e/i18n.spec.ts, theme.spec.ts  N
```

## Key design points

1. **One source of truth per language** ([R2](research.md#r2-dictionaries)): `en` is a plain object
   whose type is the dictionary type; `ar` is declared as that type. Missing or extra keys fail
   `tsc` (SC-002), and a unit test also walks both objects for empty strings and placeholder
   mismatches.
2. **Server first** ([R1](research.md#r1-where-the-choice-lives-and-the-default), [R5](research.md#r5-client-components)):
   Server Components call `getI18n()`; the root layout passes only the active dictionary to
   `I18nProvider`, so the Arabic text is not shipped to English visitors and vice versa.
3. **Switching** ([R9](research.md#r9-switching-language)): the language switch writes the cookie and
   calls `router.refresh()`: same address, server re-render in the new language. The theme toggle
   writes its cookie and flips the `dark` class at once, no server round trip.
4. **No flash** ([R8](research.md#r8-theme)): with a theme cookie, the server renders the class; with
   none, an inline head script reads `prefers-color-scheme` before paint.
5. **Direction** ([R6](research.md#r6-right-to-left-layout)): `dir` on `<html>`; physical utilities
   (`ml-`, `pr-`, `left-`, `text-left`…) become logical (`ms-`, `pe-`, `start-`, `text-start`…);
   directional icons get `rtl:rotate-180`; drawers open from the `end` side.
6. **Errors and validation** ([R4](research.md#r4-api-error-messages-and-server-actions), [R7](research.md#r7-form-validation-messages)):
   `friendlyMessage(code, t)` and schema factories `createXSchema(t.validation)`; the browser and
   the Server Action build the same schema from the same language.

## Regression impact (existing behaviour that changes)

- Every page's text now comes from the dictionary: English wording stays as today, so existing
  tests that assert English text keep passing through the default English provider.
- `formatMoney` and `formatCairoDate` gain an optional locale (default `en`): current callers and
  tests are unaffected until they pass the locale.
- Zod schemas become factories; the old exported schema constants are replaced, and every import
  is updated in the same task.
- Header gains two buttons; header snapshot/role queries in tests are updated.
- Spacing classes change to logical ones: in English the result is identical.

## Acceptance criteria → tests

| Spec item | Test |
|---|---|
| US1 AS1–2, FR-002/003/005 | `language-switch.test.tsx` (cookie written, refresh called, same URL); e2e `i18n.spec.ts` switch + navigate + reload |
| US1 AS3–4, FR-004 | `config.test.ts` Accept-Language ranking; `server.test.ts` cookie → header → default |
| US1 AS5, FR-009/011/012 | `format.test.ts` (EGP, numbers, Cairo dates in both locales); component tests render admin data unchanged in `ar` |
| US1 AS6, FR-008 | `error-messages.test.ts` every known code in both languages, unknown → generic |
| FR-006 | e2e: `html[dir=rtl]` in Arabic; layout checks on header, drawer, cart line |
| FR-007, SC-001/002 | `dictionaries.test.ts` parity + no empty strings + same placeholders; e2e Arabic purchase and admin paths assert no English UI words in key regions |
| FR-010 | `format.test.ts` Arabic plural forms for 0, 1, 2, 3, 11, 100 |
| US2 AS1–2 | admin component tests in `ar`; e2e admin path |
| US3, FR-013–016, SC-004 | `theme-toggle.test.tsx`; `theme.test.ts`; e2e `theme.spec.ts` (20 loads, class present before first paint via init script) |
| FR-017, SC-005 | manual contrast check in both themes (quickstart) |
| SC-006 | full existing Vitest and Playwright suites green |

## Phases (for /speckit-tasks)

1. Setup: constitution amendment; i18n core (config, format, server, client, browser) and theme
   core, with tests.
2. US1 Storefront Arabic: layout wiring, language switch, dictionaries, then page groups (catalog,
   product, cart, auth, checkout, account, errors), schemas, actions, error messages, RTL pass.
3. US2 Admin Arabic: admin dictionary and every admin page/component/schema/action.
4. US3 Theme (small, independent of the language work): toggle in the header, head script,
   layout class.
5. Polish: e2e specs, contrast check, coverage, docs.

## Complexity Tracking

| Item | Why | Simpler alternative rejected because |
|---|---|---|
| Constitution says Node.js 24 LTS; CI/hosting use Node 22 | changed for MonsterASP (no Node 24 there) before this feature | not part of this feature; flagged for the developer to amend separately |
