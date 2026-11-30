# Contract: Pages and Routes (005-frontend-store)

All pages are Server Components unless marked (C) for the interactive part inside them.

| Route | Access | Data (API) | Content |
|---|---|---|---|
| `/` | all | `GET /api/products?featured=true&pageSize=12`, categories (layout) | featured products, entry points to top-level categories |
| `/products` | all | `GET /api/products?<query>`, `GET /api/products/filters?category=` | grid (12/page), filters (C; drawer on < `md`), sort (C), pagination, result count, empty state |
| `/products/[slug]` | all | `GET /api/products/{slug}` | gallery + variant picker (C), description; `generateMetadata` title `"<name> \| Store"`, description from the product (≤ 160 chars) |
| `/login` | visitor | — | login form (C); `?returnUrl=` |
| `/register` | visitor | — | register form (C); `?returnUrl=` |
| `/account` | Customer | `GET /api/auth/me` (Bearer) | full name, email |
| `/admin` | Admin | — | placeholder ("Admin area — coming soon") |
| `/not-allowed` (rewrite target) | — | — | "You don't have access to this page", link home; status 403 |
| not found | — | — | `not-found.tsx`: message + links to home and products; status 404 |
| error | — | — | `error.tsx` (C, required by Next.js): friendly message, "Try again" + home link |
| root-layout error | — | — | `global-error.tsx` (C, own `<html>`/`<body>`): same message and links; for errors the root layout itself throws |
| `/auth/session-ended` | all (Route Handler) | — | clears session cookies, redirects to login ([session.md](session.md#route-handler-get-authsession-endedreturnurlpath)) |

## Layout (every page)

Header: logo → `/`; category menu (C for open/close; data from `GET /api/categories` on the
server; if that call fails the menu renders empty and the page still works): each top level links to `/products?category=<slug>`, children likewise; search box (GET
form to `/products?search=`); account menu: visitor → "Log in", "Register"; logged in →
full name + "Log out" (form posting `logoutAction`), admins also "Admin"; cart slot (empty element
reserved for 006). Footer: store name, category links.

## Product list query

Parameters and fallbacks: [data-model.md](../data-model.md#product-list-query-url). Example:
`/products?category=shoes&size=42&sort=priceAsc&page=2`.

## Redirect rules

[research R6](../research.md#r6-reading-the-session-and-route-rules) (table) and
[R7](../research.md#r7-returnurl-safety-fr-014) (`returnUrl`). Login redirect keeps the original
path and query: `/login?returnUrl=%2Faccount`.

## Accessibility and layout

- Phone-first; filters in a drawer (shadcn `Sheet`) below the `md` breakpoint, a sidebar from `md`.
- Color and size pickers are radio groups with visible labels; disabled sizes are `aria-disabled`
  and announced "out of stock"; quantity has − / + buttons with an accessible label and bounds.
- Images: alt `"<product> – <color>"`; `sizes` per [research R9](../research.md#r9-images).
