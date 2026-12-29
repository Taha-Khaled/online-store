# Quickstart: verify theme and languages

## Prerequisites

- Local backend running with seed data (as in 005 quickstart), frontend `.env.local` pointing at it.
- `cd frontend && npm ci`

## Automated

```powershell
npx tsc --noEmit                  # a missing Arabic key fails here (SC-002)
npm run lint
npx vitest run tests/i18n tests/components/layout --coverage
npx vitest run                    # full suite, SC-006
npx playwright test e2e/i18n.spec.ts e2e/theme.spec.ts
```

Run Vitest from PowerShell (the Bash tool breaks the runner on this machine).

## Manual

1. `npm run dev`, open http://localhost:3000 in a browser set to English.
2. Press **العربية** in the header: same page, Arabic, right to left, Cairo font. Open the catalog,
   a product, the cart: no English interface text; prices like `350.00 ج.م.`.
3. Reload and close/reopen the browser: still Arabic. Clear cookies, set the browser's language to
   Arabic first, reload: Arabic without choosing.
4. Log in as `admin@store.local`: every admin page is Arabic and RTL; dashboard figures and order
   dates are formatted in Arabic; product names stay as entered.
5. Trigger errors: wrong password, add more than 5 of an item, stop the backend and open the
   catalog: messages in Arabic.
6. Press the theme toggle: dark at once. Reload 10 times: no light flash. Clear the `theme` cookie
   with the OS in dark mode: dark from the first paint.
7. Contrast (SC-005): in both themes and both languages, check header, product card, cart, checkout
   form errors, admin table and status badges with the browser's accessibility contrast tool.
