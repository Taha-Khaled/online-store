# Research: Frontend Admin (007-frontend-admin)

Sources: the 004 admin contract (`specs/004-backend-admin/contracts/api.md`) and spec, the backend
code it describes (read only: `SlugRules`, `DashboardRangeValidator`,
`AdminOrderListQueryValidator`), the 005/006 frontend code, and the Next.js 16.4.6 docs bundled in
`node_modules/next/dist/docs` (2026-12-03). Developer decisions from the `/speckit-plan` input are
recorded as decisions; findings fill the gaps they left open.

## R1. Slug on edit (spec fix 1)

- **Finding**: `PUT /api/admin/products/{id}` — "an omitted/null `slug` keeps the current slug"
  (contract; 004 spec: "it is not regenerated from the new name, so store links don't break"). An
  empty string is *not* omitted: `SlugRules.IsValid("")` is false, so `""` is a 400.
- **Decision**: the edit form starts with the current slug and always sends it. If the admin
  clears the field, the action sends `null` and the page says "The current slug is kept". The
  generated-slug preview is shown **on create only**: on edit a cleared field never produces a new
  slug, so a preview there would be wrong (this refines the plan input, which suggested a preview
  "when the admin clears the field"). FR-012 updated.

## R2. Date ranges (spec fixes 2 and 3)

- **Order list**: `AdminOrderListQueryValidator` only requires `from < to` when both are given; no
  length limit. The form checks start ≤ end (Cairo dates) and nothing else. Edge case updated.
- **Dashboard**: `DashboardRangeValidator` requires `from < to` and `to − from ≤ 366 days`; `to`
  defaults to now but **a `to` in the future is accepted** (no rule against it). So "today
  included" can end at the start of tomorrow in Cairo without capping. The form allows at most 366
  Cairo days end-inclusive, which is exactly ≤ 366 × 24 h in UTC except across a DST change where
  a day is 23 or 25 h; the form therefore checks the converted UTC span (≤ 366 × 24 h), the same
  value the API checks.
- **Conversion** (pure `lib/admin/cairo-dates.ts`): a Cairo calendar date `YYYY-MM-DD` → the UTC
  instant of Cairo midnight, found with the 005 approach (`Intl.DateTimeFormat` with
  `timeZone: 'Africa/Cairo'`): take midnight UTC of that date, read Cairo's offset at that instant
  with `Intl` (`timeZoneName: 'longOffset'`), subtract it, then re-check the offset at the result
  (DST days). Range `[from, to]` → `[cairoMidnight(from), cairoMidnight(to + 1 day))`. Today in
  Cairo is formatted with the same `Intl`. No date library.
- **Tests** on winter (UTC+2), summer (UTC+3) and both change days of 2026 (Egypt: last Friday of
  April 00:00 → 01:00, last Thursday of October 24:00 → 23:00), plus month and year ends.

## R3. Structure (developer: "feature folders, the same way 005/006 organize theirs")

- **Finding**: 005/006 do not use `src/features/`; they split by layer then domain:
  `src/lib/<domain>/` (server-only API wrappers in `src/lib/api/`, actions, pure helpers, schemas)
  and `src/components/<domain>/`, with tests mirroring `src/` under `tests/`.
- **Decision**: follow that real convention, with an `admin` domain level:
  `src/lib/api/admin/*.ts` (one server-only module per resource), `src/lib/admin/<area>/`
  (actions, schemas, pure helpers) and `src/components/admin/<area>/`. Pages under
  `src/app/admin/`. This keeps one convention across the app instead of starting a second one.

## R4. API client: multipart and admin reads

- **Decision**: extend the 005 `apiFetch` with an optional `formData?: FormData` (sent as the body
  without a JSON content type, so `fetch` sets the multipart boundary). Additive: existing callers
  unchanged; tested like the 006 `accessToken` option. No new client.
- Admin reads (`getAdminProducts`, `getAdminProduct`, `getLookups`, `getAdminOrders`,
  `getAdminOrder`, `getDashboard`) and writes are typed from the 004 contract in
  `src/lib/api/admin/*`, all with `auth: true`. `getAdminProduct`/`getAdminOrder` return `null` on
  their 404 codes, like 006's `getOrder`.

## R5. Image upload through a Route Handler (developer decision; critical)

- **Decision**: `POST /admin/products/[id]/images/upload` → `src/app/admin/products/[id]/images/upload/route.ts`.
  The global Server Actions body limit (1 MB) stays as it is.
- **Order of checks** (each refusal returns the shared result shape, JSON, never an HTML error):
  1. `Origin` must equal the store's own origin (scheme + host from `x-forwarded-host` /
     `x-forwarded-proto`, else `host` and the request URL), the same comparison Next.js makes for
     Server Actions. Missing or different → 403 `{ ok: false, message: "This upload was refused." }`.
     The session cookies are `SameSite=Lax`, so browsers already leave them off cross-site POSTs;
     Route Handlers get no built-in origin check (unlike Server Actions), so this explicit check is
     defense in depth against cross-site form posts.
  2. Product id `^[1-9]\d{0,9}$` ≤ int32, else 404 shape.
  3. `Content-Length` must be present and ≤ 5 MiB + 64 KiB, checked before the body is read:
     missing → 411 with "The upload could not be read. Please try again."; larger → 413 with "The
     file is larger than 5 MB.".
  4. Read the body as a stream, counting bytes, and stop (413) as soon as the count passes the
     limit; at the end the count must equal `Content-Length`, otherwise refuse (400 "could not be
     read"). This guarantees a body truncated by the proxy's buffer, or a lying length, is never
     forwarded (developer addition, 2026-12-03). The counted bytes are then parsed as form data
     (`new Response(bytes, { headers: { 'content-type': … } }).formData()`); then check again: one `file` part, `File` size 1 B – 5 MiB, MIME
     type in {image/jpeg, image/png, image/webp}; optional `colorId` (positive int), `isMain`
     (`"true"`/`"false"`). Anything else → 400 shape with a field message.
  5. Forward with `apiFetch('/api/admin/products/{id}/images', { method: 'POST', formData, auth: true })`
     (file, colorId, isMain). Map `invalidImage` → message on the file field, field error on
     `colorId` → color field, `imageConflict` → "Please try again.", `productNotFound` → 404 shape,
     401 → `{ ok: false, sessionEnded: true }` (the client then goes to the session-ended
     handler), anything else → generic.
  6. Success → `revalidatePath('/', 'layout')`, 200 `{ ok: true }`.
  - Never logs the file name, size or contents (FR-004 spirit; constitution logging rules).
- **Proxy**: the matcher already covers `/admin/**` (renewal + route rules run; non-admins get the
  403 rewrite or the login redirect before the handler runs). Next 16 buffers the body through the
  proxy up to `experimental.proxyClientMaxBodySize`, default **10 MB**, truncating (not rejecting)
  anything larger (`proxyClientMaxBodySize.md`). 5 MiB + 64 KiB fits, so **no config change**; the
  handler's `Content-Length` check (step 3) runs before the body is read, so a truncated oversize
  body is never parsed.
- **Browser**: the upload form checks MIME type and extension (`.jpg .jpeg .png .webp`) and size
  ≤ 5 MiB for a quick message, then `fetch`es the store's own route (same origin; not the API, so
  the 005/006 network guard still holds). Because the proxy answers an ended session with a
  redirect to login (and a non-admin with HTML), the form treats a redirected or non-JSON response,
  like `sessionEnded`, as "session ended" and navigates to
  `/auth/session-ended?returnUrl=<edit page>`; it never parses such a response (developer
  addition, 2026-12-03).
- **Alternatives rejected**: raising `serverActions.bodySizeLimit` (applies to every action in the
  store); a client upload straight to the API (breaks constitution III).

## R6. Image URLs (FR-034)

- **Finding**: `next.config.ts` already allows `${IMAGES_BASE_URL origin}/images/**`, which covers
  both `/images/products/**` and `/images/uploads/**`. **No change**; a unit test on the pattern is
  not possible (config file), so the e2e upload test proves an uploaded image renders through
  `/_next/image`.

## R7. Mutations and refresh (developer decision)

- **Decision**: one result type for every admin action and the upload route:
  `{ ok: true, notice?: string } | { ok: false, message: string, fieldErrors?: Record<string,string>, details?: … }`.
  Each Server Action: zod parse (same schema as the form) → API call → map error with a per-action
  code table (contracts/server-actions.md) and `friendlyMessage` (extended with the 004 codes) →
  `revalidatePath('/', 'layout')` on success (admin and store pages both read live data). 401 →
  `redirect('/auth/session-ended?returnUrl=…')` as in 006.
- **"Product was deactivated" notices** (FR-020, FR-024): `DELETE` variant/image returns 204 with
  no body. The action reads the product (`GET /api/admin/products/{id}`) before and after the
  delete and returns `notice: "This was the product's last …; the product was deactivated."` when
  it went from active to inactive. Two extra reads on a rare admin action; no backend change.

## R8. Stock conflict (developer decision, refined by the contract)

- **Finding**: `409 stockChanged` already carries `details: { variantId, stock, version }`, the
  current values. No product reload is needed to show them.
- **Decision**: `updateStockAction({ variantId, stock, version })` returns on conflict
  `{ ok: false, conflict: { currentStock, version } }`. The row shows "Stock changed to X since you
  opened this page" with **Apply N anyway** (same action, the new `version`) and **Keep X** (closes
  the conflict, shows X). A further conflict repeats the flow. Nothing retries automatically
  (SC-003).

## R9. Orders

- Status buttons from `allowedNextStatuses` only: `Confirmed → "Confirm"`, `Shipped → "Ship"`,
  `Delivered → "Deliver"`, `Cancelled → "Cancel"` (with the 006 `AlertDialog`: "Cancel order
  ORD-…? The items go back to stock."). `invalidStatusTransition` → message + revalidate (current
  status and its actions appear); `orderConflict` → "Please try again."; `orderNotFound` → 404
  message.
- The 006 `OrderStatusBadge` and `status.ts` labels are reused (one label map, FR-032 of 006).

## R10. Slug preview

- **Decision**: pure `lib/admin/slugify.ts` mirroring `SlugRules.FromName` exactly: NFD
  normalization, drop combining marks (`\p{Mn}`), lowercase, keep ASCII `a–z0–9`, every run of
  other characters becomes one hyphen, no leading/trailing hyphen; child category slug =
  `parentSlug-` + child slug (empty child → empty). Tests: `Hoodies` under `men` → `men-hoodies`,
  `Test Hoodie` → `test-hoodie`, `Café  Crème--Tee` → `cafe-creme-tee`, `!!!` → `` (refused),
  leading/trailing symbols, digits.
- The form refuses a name whose preview is empty ("The name needs at least one letter or digit.")
  and the product slug `filters`.

## R11. List pages and search params

- Products: `search` (≤ 100), `categoryId` (positive int), `active`/`featured`/`lowStock`
  (`true`/`false`), `sort` (enum, default `newest`), `page` (int ≥ 1). Orders: `status` (enum),
  `search`, `from`/`to` (`YYYY-MM-DD`, real dates), `page`. Dashboard: `from`/`to`. Each value is
  parsed with its own zod schema and `.catch(default)`, so one bad value never discards the
  others (spec edge case). Out-of-range combinations (reversed dates) are dropped together with a
  notice instead of calling the API with a 400 range.
- Filters are GET forms (no client state); paging links keep the other parameters.

## R12. UI components and dependencies

- **Decision**: no new npm package. Extra shadcn components needed: `textarea` and `table` (plain
  markup + `cn`, no dependencies). The shadcn CLI tried to add an unapproved `cn` package in 006,
  so both are written from the registry source with the project's import aliases, as 006 did for
  `alert-dialog`. Date pickers are native `<input type="date">` (enough for Cairo calendar dates).
  Selects are native `<select>` elements styled like the inputs (they work in plain GET filter
  forms and need no client code).

## R13. Admin layout and the 005 test

- `src/app/admin/layout.tsx` (server): checks the session again (005 pattern), renders a nav
  (Dashboard, Products, Categories, Orders, View store) and the page. Its visible title is a
  heading "Admin area", so 005's `protection.spec` ("admin lands on /admin … heading 'Admin area'")
  keeps passing unchanged. The 005 account menu already links an admin's name to `/admin` — no
  change.
- The root layout's header stays (admins already see no cart, 006).

## R14. Tests and e2e isolation

- Vitest + MSW: a stateful admin fake in `tests/msw/admin.ts` (products, variants with versions,
  images, categories, orders with allowed transitions, dashboard) like 006's shopping fake, reset
  after each test.
- Playwright (006 setup, fresh `OnlineStore_E2E`, one worker):
  - unique names `E2E <area> <timestamp>-<random>` for products and categories;
  - setup that is not under test goes through the API from Node (a standalone
    `request.newContext`, as 006's `adminApi()`): placing customer orders, the "customer buys
    meanwhile" purchase in AC 6;
  - generated test files: a 1×1 PNG from a base64 constant, a text file named `.jpg`, a 5 MiB + 1 B
    buffer named `.png` — all in memory via `setInputFiles({ name, mimeType, buffer })`;
  - stock-changing setups use variants no other spec reads (chosen in tasks), or the test's own
    product;
  - **catalog isolation** (analysis I1): 005's `browse.spec` counts exactly 18 products and the
    seeded category menu, and admin specs run before it (file-name order). An auto-used
    `catalogCleanup` fixture records every product a test activates and every category it creates
    and, in teardown (also on failure), deactivates those products and deletes those categories
    through the admin API from Node. Test products go only into seeded child categories and end
    inactive; test categories never get products (products can't be deleted, so such a category
    could never be removed);
  - **one worker**: the config already runs `workers: 1`, `fullyParallel: false`, so no admin spec
    runs while another spec counts the catalog. Chosen over a separate admin project with
    `dependencies` (which would also work) because it needs no config change; the cleanup fixture
    fails at once if more than one worker is running, so a CLI `--workers` override can't
    silently break this.
- The 005 `admin-page` unit test changes (placeholder → dashboard); `protection.spec` stays as is
  (R13).
