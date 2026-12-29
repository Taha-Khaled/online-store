# UI Contract: Theme and Language

## Header controls (every page, storefront and admin)

| Control | Shows | On press |
|---|---|---|
| Language switch | the other language in its own name (`English` / `العربية`), `lang` set on the label | writes cookie `locale`, re-renders the current page on the server (same URL); button shows pending |
| Theme toggle | sun in dark mode / moon in light mode; `aria-label` = "Switch to light/dark theme" in the active language; `aria-pressed` reflects dark | writes cookie `theme`, toggles `dark` on `<html>` immediately |

## Root document

- `<html lang="{locale}" dir="ltr|rtl" class="… [dark]" suppressHydrationWarning>`
- `<head>` contains the system-theme script only when there is no `theme` cookie.
- Page `<title>` and description come from the active dictionary.

## `src/i18n` module API

| Export | Where | Contract |
|---|---|---|
| `LOCALES`, `Locale`, `DEFAULT_LOCALE` | `config.ts` | `['en','ar']`, `'en'` |
| `parseLocale(v)` | `config.ts` | valid locale or `null` |
| `localeFromAcceptLanguage(header)` | `config.ts` | ranks by `q` then order; `ar-*`→`ar`, `en-*`→`en`; none → `en` |
| `dir(locale)` | `config.ts` | `'rtl'` for `ar`, else `'ltr'` |
| `localeCookie(locale)` | `config.ts` | `locale=<l>; Max-Age=31536000; Path=/; SameSite=Lax` |
| `createI18n(locale, dict)` | `format.ts` | `{ locale, dir, t, format(tpl, vars), plural(forms, n, vars?), money(n), number(n), date(v) }` |
| `getLocale()`, `getI18n()` | `server.ts` (server-only) | cookie → Accept-Language → `en`; cached per request |
| `I18nProvider`, `useI18n()`, `useT()`, `useLocale()` | `client.tsx` | English when no provider |
| `browserLocale()` | `browser.ts` | cookie → `navigator.languages` → `en` |

## `src/lib/theme.ts`

| Export | Contract |
|---|---|
| `Theme` | `'light' \| 'dark'` |
| `parseTheme(v)` | valid theme or `null` |
| `themeCookie(theme)` | `theme=<t>; Max-Age=31536000; Path=/; SameSite=Lax` |
| `SYSTEM_THEME_SCRIPT` | adds `dark` to `<html>` when the device prefers dark; never throws |

## Error messages

`friendlyMessage(code: string, t: Dictionary): string` returns `t.errors[code]` for known API
codes and `t.errors.generic` otherwise. It never returns server-provided text.
