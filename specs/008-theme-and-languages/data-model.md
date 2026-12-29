# Data Model: Light/Dark Theme and Arabic/English

No server data changes. Two browser cookies and two in-code catalogs.

## Cookie `locale`

| Field | Value |
|---|---|
| Values | `en`, `ar`; anything else is ignored |
| Lifetime | 1 year (`Max-Age=31536000`), `Path=/`, `SameSite=Lax` |
| Written by | the language switch (browser) |
| Read by | root layout, `generateMetadata`, Server Actions (server); `global-error` (browser) |
| Absent | `Accept-Language` decides (R1), else `en` |

## Cookie `theme`

| Field | Value |
|---|---|
| Values | `light`, `dark`; anything else is ignored |
| Lifetime | 1 year, `Path=/`, `SameSite=Lax` |
| Written by | the theme toggle (browser) |
| Read by | root layout (server) |
| Absent | device `prefers-color-scheme` via the head script |

Neither cookie is `HttpOnly` (the browser writes them) and neither holds personal data.

## Dictionary (`Dictionary = typeof en`)

Top-level sections (indicative): `meta`, `header`, `footer`, `catalog`, `product`, `cart`,
`checkout`, `auth`, `account`, `orders`, `errors`, `validation`, `common`, `admin` (with its own
`dashboard`, `products`, `variants`, `images`, `categories`, `orders`, `validation`).

Rules:

- `ar` has exactly the keys of `en` (type-checked).
- No value is empty.
- A value with `{placeholders}` has the same placeholder names in both languages.
- Count messages are `PluralForms` `{ zero?, one, two?, few?, many?, other }`; English uses `one` and
  `other`.
- Order statuses and API error codes each have one entry per value the API can return.

## Formatting (per locale)

| What | `en` | `ar` |
|---|---|---|
| Money | `en-EG`, EGP | `ar-EG`, EGP, Latin digits |
| Number | `en-EG` | `ar-EG`, Latin digits |
| Date | `en-GB`-style medium date + short time, Africa/Cairo | `ar-EG`, Africa/Cairo |
| Direction | `ltr` | `rtl` |
| Font | Geist | Cairo |
