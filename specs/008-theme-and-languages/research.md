# Research: Light/Dark Theme and Arabic/English

## R1. Where the choice lives and the default

- **Decision**: cookie `locale` (`en` | `ar`), one year, `Path=/`, `SameSite=Lax`, written by the
  browser. The server reads it with `cookies()`; without a valid value it ranks the
  `Accept-Language` header by quality and order and picks the first of `ar`/`en` (any `ar-*`
  counts as `ar`); with neither, `en`. Wrapped in React `cache()` so one request reads it once.
- **Rationale**: FR-003/004/005: no URL prefix, first paint already right, works for Server
  Components, metadata and Server Actions alike.
- **Alternatives**: `/ar/...` route segment (changes every address and the proxy matcher,
  rejected by FR-005); localStorage (not visible to the server, flashes English first).

## R2. Dictionaries

- **Decision**: `dictionaries/en.ts` exports a plain `as const`-free object; `type Dictionary =
  typeof en`; `ar.ts` is `export const ar: Dictionary = {...}`. Placeholders `{name}`; counts are
  `PluralForms` objects. Admin text sits under `t.admin` in its own files.
- **Rationale**: compile-time completeness (SC-002) with no library; one place to find text.
- **Alternatives**: JSON files + a loader (no type safety without codegen); `next-intl` or similar
  (new dependency, not approved).

## R3. Formatting: money, numbers, dates, plurals

- **Decision**: `Intl` with `en-EG` / `ar-EG`. Money: `currency: 'EGP'`; Arabic uses
  `numberingSystem: 'latn'` (Latin digits, as Egyptian shops write prices).
  Plain numbers follow the same rule. Dates keep `timeZone: 'Africa/Cairo'` and the existing
  `dateStyle: 'medium', timeStyle: 'short'`, with Arabic month names in `ar`. Plurals via
  `Intl.PluralRules`; a missing Arabic form falls back to `other`.
- **Rationale**: FR-009/010 and constitution V; no dependency.
- **Note**: the spec's assumption "digits of the chosen language's standard formatting" is refined
  here to Latin digits in Arabic, the reference's choice; the developer may switch to Arabic-Indic
  by removing `numberingSystem`.

## R4. API error messages and Server Actions

- **Decision**: the code → message map becomes code → dictionary key under `t.errors`;
  `friendlyMessage(code, t)`; unknown codes → `t.errors.generic`. Server Actions call
  `getI18n()` and return already-translated messages, as they return English today.
- **Rationale**: FR-008; keeps actions' return contract unchanged.

## R5. Client Components

- **Decision**: `I18nProvider` in the root layout with `{ locale, dictionary }`; hooks `useI18n`,
  `useT`, `useLocale`. Default context value is English, so components rendered in tests without
  a provider keep today's English output.
- **Rationale**: only the active dictionary is serialized to the browser; existing tests stay valid.

## R6. Right-to-left layout

- **Decision**: `dir` on `<html>`; replace physical Tailwind utilities with logical ones across
  components; `rtl:rotate-180` on chevrons/arrows; sheets/drawers open from the start side (left in English as
  before, right in Arabic); mixed-direction
  values (names, order numbers, SKUs, phones, emails) wrapped in `<bdi>`.
- **Rationale**: FR-006/012; Tailwind 4 supports logical utilities and the `rtl:` variant natively.

## R7. Form validation messages

- **Decision**: each schema module exports `createXSchema(m: Dictionary['validation'])`; forms call
  it with `useT().validation`, actions with `(await getI18n()).t.validation`.
- **Rationale**: same rules in browser and server, messages in the visitor's language.

## R8. Theme

- **Decision**: cookie `theme` (`light` | `dark`), one year. Root layout adds `class="dark"` when the
  cookie says dark; with no cookie, an inline `<script>` in `<head>` adds it when
  `prefers-color-scheme: dark` matches. `suppressHydrationWarning` on `<html>`. The toggle flips the
  class and writes the cookie; it reads the current state from the class (`useSyncExternalStore`
  with a `MutationObserver`). The existing `.dark` tokens in `globals.css` are reused.
- **Rationale**: FR-013–016, SC-004 with no dependency.
- **Alternatives**: `next-themes` (new dependency).

## R9. Switching language

- **Decision**: write the cookie, then `router.refresh()` inside a transition (button shows pending).
  Address unchanged; unsaved client form state may reset (spec edge case).
- **Alternatives**: full `location.reload()` (slower, loses scroll).

## R10. Pages outside the root layout

- **Decision**: `global-error.tsx` reads the cookie in the browser (`browserLocale()`), falls back to
  `navigator.languages`, and renders with the matching dictionary and `dir`.

## R11. Fonts

- **Decision**: Arabic pages use `Cairo` (Arabic + Latin subsets) under the same `--font-sans`
  variable; English keeps `Geist`.

## R12. Tests

- **Decision**: unit tests for every `i18n/` and `theme` module (both locales, edge cases from the
  spec); a parity test over both dictionaries; tests for the two switches; changed components get at
  least one Arabic render where behaviour differs (direction, plural, formatting). Playwright: Arabic
  purchase path, Arabic admin path, theme persistence without flash. Coverage ≥ 80% on changed code.
- **Rationale**: constitution coverage gate; SC-001/002/004/006.

## R13. Constitution amendment

- **Decision**: Project Context "English only, LTR, EGP only." → "English and Arabic (RTL) for the
  storefront and the admin dashboard; EGP only."; version 1.8.3 → 1.9.0, Last Amended 2026-12-29;
  committed as `docs #F008-T001`.
