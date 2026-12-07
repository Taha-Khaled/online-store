# Contract: Admin Pages and Routes (007-frontend-admin)

All pages are under `src/app/admin/`, server-rendered and dynamic (they read the session cookies,
and every API call is `no-store`). (C) marks the interactive Client Component inside. Access: the
005 route rules (proxy) — visitor → `/login?returnUrl=<path>`, customer → "not allowed" (403),
admin → page; the admin layout checks the session again. A 401 from the API →
`/auth/session-ended?returnUrl=<path>` (005).

| Route | Data (API, from the server) | Content |
|---|---|---|
| layout | — | heading "Admin area"; nav: Dashboard `/admin`, Products `/admin/products`, Categories `/admin/categories`, Orders `/admin/orders`, View store `/`; current item marked (`aria-current`); stacks above the content on phones |
| `/admin` | `GET /api/admin/dashboard?from&to` | range form (C, two date inputs) ; revenue, total orders, five status counts (linking to `/admin/orders?status=…`), best sellers (link to the product's edit page), low-stock variants (link to `/admin/products?search=<sku>`) |
| `/admin/products` | `GET /api/admin/products?…`, `GET /api/admin/lookups` (category filter) | GET filter form; table: image, name (→ edit), category, price, Active/Inactive and Featured badges, variants, total stock, "Low stock" marker; pagination; "New product" → `/admin/products/new`; empty state |
| `/admin/products/new` | lookups | product form (C), create → edit page |
| `/admin/products/[id]` | `GET /api/admin/products/{id}`, lookups | status panel with Activate / Deactivate (C); details form (C); variants table with stock editor and delete (C); add-variant form (C); images grid by color with main / order / delete (C); upload form (C) posting to the upload route; unknown id → 404 |
| `/admin/categories` | lookups (tree) | tree with slugs; create form (C) with parent select (top-level categories + "None") and slug preview; rename (C) per category with "The slug stays …" note; delete (C) with confirmation |
| `/admin/orders` | `GET /api/admin/orders?…` | GET filter form (status, search, from, to); table: number (→ details), date (Cairo), customer name and email, status badge, items, total; pagination; empty state |
| `/admin/orders/[id]` | `GET /api/admin/orders/{id}` | status badge, dates, customer (name, email, phone), shipping, notes, items (snapshots), totals; status buttons (C) from `allowedNextStatuses`; unknown id → 404 |
| `POST /admin/products/[id]/images/upload` | Route Handler → `POST /api/admin/products/{id}/images` | see [upload.md](upload.md) |

## Accessibility and layout

Tables become stacked rows below `md`. Every icon button has an accessible name. Badges carry text
(not color only). Dialogs are shadcn `AlertDialog`. Messages use `role="status"` (notices) or
`role="alert"` (errors). The 005 header stays above the admin layout (admins see no cart).
