# Feature Specification: Frontend Admin — Dashboard, Catalog Management & Orders

**Feature Branch**: `feat/007-frontend-admin`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "Frontend admin for the online clothing & shoes store: the admin area
for the dashboard, products, variants and stock, images, categories, and orders. Frontend only; no
backend changes. Builds on 005 and 006 and uses the 004 admin API." (The full description, the 13
acceptance criteria and the out-of-scope list supplied by the developer are reproduced in the
requirements below.)

**Tracking**: GitHub issue #11, shared with 005 and 006. This is its last feature: commit work items
use `#F007-T0xx` and the PR description uses `Closes #11`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin sees how the store is doing (Priority: P1)

The store owner logs in, lands on the admin dashboard and sees revenue, order counts per status,
best sellers and low-stock variants for a date range they choose.

**Why this priority**: the admin's landing page and the reason to open the admin area every day;
it also delivers the admin layout every other story uses.

**Independent Test**: log in as the admin, compare the dashboard with the API's dashboard for the
same range, change the range, and follow a low-stock link.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** the admin logs in, **Then** they land on `/admin` and see
   revenue, total orders, orders per status (all five, zeros included), best sellers and low-stock
   variants, matching the API's dashboard for the same range. *(AC 1)*
2. **Given** the dashboard, **When** no range is chosen, **Then** the last 30 days (Cairo dates,
   today included) are shown.
3. **Given** the range picker, **When** the admin picks a start after the end, or a range longer
   than 366 days, **Then** the form explains the problem and nothing is loaded.
4. **Given** a low-stock variant on the dashboard, **When** the admin follows it, **Then** they
   reach that product in the admin products area.
5. **Given** a logged-in customer, **When** they open any `/admin` page, **Then** they see the "not
   allowed" page; **Given** a visitor, **Then** they are sent to login and back. *(AC 2)*
6. **Given** any admin page, **When** the admin looks at dates and money, **Then** dates are in
   Cairo time and money in EGP. *(AC 11)*

---

### User Story 2 - Admin manages products, variants and stock (Priority: P1)

The admin finds products (active and inactive), creates a new one, edits its details, adds variants
with stock, corrects stock without ever overwriting a sale, deletes variants that were never
ordered, and activates or deactivates the product.

**Why this priority**: the catalog is what the store sells; without it nothing new can be sold.

**Independent Test**: create a product, add variants, edit stock while a customer buys from the
same variant, delete variants, and toggle the product's status; check the store's pages.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** the admin opens the product list, **Then** it shows active
   and inactive products; searching by a SKU finds its product; the low-stock filter shows only
   products with a low-stock variant; filters, sort and page are kept in the address. *(AC 3)*
2. **Given** the create form, **When** the admin types a name, **Then** the slug that will be
   generated is previewed; **When** they choose a category, **Then** only child categories (e.g.
   Men → T-Shirts) are offered.
3. **Given** a new product in Men → T-Shirts, **When** it is created, **Then** it is inactive and
   the admin lands on its edit page; **When** they activate it, **Then** they are told that
   variants and images are missing. *(AC 4)*
4. **Given** that product, **When** the admin adds Black/M with stock 10 and uploads a PNG and
   activates it, **Then** activation succeeds and the product appears in the store's `/products`.
   *(AC 4)*
5. **Given** a slug already in use, or the reserved slug `filters`, **When** the admin saves,
   **Then** the error appears on the slug field and nothing else is lost.
6. **Given** a variant whose stock the admin is editing, **When** a customer buys from it
   meanwhile and the admin then saves, **Then** the admin sees the current stock and can apply
   their number again on purpose, which then succeeds. *(AC 6)*
7. **Given** an existing color and size, **When** the admin adds the same variant again, **Then**
   they are told it already exists.
8. **Given** a seeded variant that was ordered, **When** the admin deletes it, **Then** they are
   told it can't be deleted; **Given** an unused variant, **When** they delete it after
   confirming, **Then** it is removed. *(AC 7)*
9. **Given** an active product with one variant, **When** that variant is deleted, **Then** the
   admin is told the product was deactivated.
10. **Given** an active product, **When** the admin deactivates it, **Then** they are told it
    disappears from the store at once.

---

### User Story 3 - Admin manages product images (Priority: P2)

The admin uploads images for a product, per color, chooses the main image and the display order,
and deletes images they no longer want.

**Why this priority**: a product cannot be activated without an image, but images can be managed
after the rest of the catalog work.

**Independent Test**: upload valid and invalid files, change the main image and the order, and
delete images, checking the store's product page.

**Acceptance Scenarios**:

1. **Given** a product's edit page, **When** the admin uploads a JPEG, PNG or WebP of up to 5 MB
   with an optional color and "make main", **Then** it appears in the grid under its color and in
   the store.
2. **Given** a text file renamed `.jpg`, or an image over 5 MB, **When** the admin uploads it,
   **Then** a friendly error is shown and nothing is added. *(AC 5)*
3. **Given** two images of a color, **When** the admin sets the other one as main and changes the
   display order, **Then** the grid and the store show the new main image and order. *(AC 8)*
4. **Given** an image, **When** the admin deletes it after confirming, **Then** it is gone;
   **Given** the last image of an active product, **Then** the admin is told the product was
   deactivated. *(AC 8)*

---

### User Story 4 - Admin organizes categories (Priority: P2)

The admin sees the category tree, adds a top-level category or a child under one, renames a
category, and deletes one that is no longer used.

**Why this priority**: categories change rarely; the seeded tree is enough to start selling.

**Independent Test**: create, rename and delete categories and check the store's category menu.

**Acceptance Scenarios**:

1. **Given** the seeded tree, **When** the admin creates "Hoodies" under Men, **Then** its slug is
   `men-hoodies`, and the generated slug was previewed before saving. *(AC 9)*
2. **Given** the parent choice, **When** the admin creates a category, **Then** only top-level
   categories (and "none") are offered as parents. *(AC 9)*
3. **Given** Men, **When** the admin deletes it, **Then** they are told it is in use. *(AC 9)*
4. **Given** a category, **When** the admin renames it, **Then** the name changes, the slug stays,
   and the page says the slug does not change. *(AC 9)*
5. **Given** an unused category, **When** the admin deletes it after confirming, **Then** it is
   gone from the tree and from the store's menu.

---

### User Story 5 - Admin moves orders through their statuses (Priority: P1)

The admin finds orders, opens one with its customer and shipping details, and confirms, ships,
delivers or cancels it, using only the actions the order allows.

**Why this priority**: orders placed by customers (006) must be fulfilled; without this, the
store cannot deliver anything.

**Independent Test**: place orders as new customers, then move them through every status and
cancel one, checking stock.

**Acceptance Scenarios**:

1. **Given** orders, **When** the admin opens the order list, **Then** they are newest first, with
   number, date, customer name and email, status, item count and total; status, search (order
   number or customer email) and a Cairo date range filter the list and stay in the address.
2. **Given** a newly placed order, **When** the admin uses the offered buttons, **Then** it moves
   Pending → Confirmed → Shipped → Delivered, and a Delivered order offers no further action.
   *(AC 10)*
3. **Given** a Confirmed order, **When** the admin cancels it after confirming, **Then** it is
   Cancelled and its items' stock is back (visible on the product's admin page). *(AC 10)*
4. **Given** an order whose status changed after the page was loaded, **When** the admin acts,
   **Then** a message explains it and the page shows the current status and its allowed actions.
5. **Given** an unknown order id, **When** it is opened, **Then** the 404 page is shown.

---

### Edge Cases

- A product, image, variant or category deleted or changed by another admin tab while the page is
  open: the action reports it in plain words and the page shows the current state.
- An image upload larger than the store's own size limit: a friendly "file too large" message, not
  a framework error page.
- An image upload with a color the product has no variant for: the API's message is shown on the
  color field.
- Unsetting the main image directly: not offered; a different image is made main instead.
- Display order outside 1–1,000, stock outside 0–10,000, price with more than 2 decimals: caught
  in the form with the API's limits.
- A name that produces an empty slug (only symbols): the preview says no slug can be made and the
  form refuses it.
- Invalid values in a list address (unknown sort, page 0, a status that does not exist, a date that
  is not a date): the default is used for that value instead of an error page.
- A dashboard date range that is reversed or longer than 366 days, or an order list date range
  that is reversed: explained in the form; nothing is requested. (The order list has no length
  limit.)
- The API is unreachable during an admin action: a friendly message; the page stays usable.
- A product edit page for an unknown id, or an order page for an unknown id: the 404 page.
- The admin's session ends while working: the next action sends them to login and back to the
  same page (005 rules).

## Requirements *(mandatory)*

### Functional Requirements

**Access and layout**

- **FR-001**: Every page under `/admin` MUST be for admins only, using the 005 route rules:
  visitors are sent to login and back, customers see the "not allowed" page. The API remains the
  authority for every action.
- **FR-002**: The admin area MUST have its own layout with navigation to Dashboard, Products,
  Categories and Orders, a link to view the store, and the account menu. It MUST work on desktop
  and tablet widths and stack usably on phones.
- **FR-003**: Admin pages MUST be rendered on the server; only forms, dialogs and pickers run in
  the browser. Every API call MUST go through the store's server: the browser never contacts the
  API, and no token is readable by browser scripts (constitution III).
- **FR-004**: The frontend MUST NOT log customer data (names, emails, phones, addresses) shown on
  admin pages.
- **FR-005**: Dates MUST be shown in Cairo time and money in EGP with the 005 helpers. Date ranges
  chosen by the admin are Cairo dates, converted to the UTC range the API expects (start of the
  first day to the start of the day after the last day).
- **FR-006**: API errors MUST be shown as friendly messages, on the matching form field when the
  API names one. Raw codes and technical details are never shown.
- **FR-007**: After every successful change, the pages and counts it affects MUST show the new
  state without a manual reload.

**Dashboard**

- **FR-008**: `/admin` MUST show revenue, total orders, orders per status (all five), best sellers
  and low-stock variants for the chosen range, as the API's dashboard returns them.
- **FR-009**: The range MUST default to the last 30 days in Cairo dates (today included) and MUST
  be kept in the page address. The form MUST check that the start is not after the end and the
  range is at most 366 days, as the API requires.
- **FR-010**: Each low-stock variant MUST link to its product in the admin products area.

**Products**

- **FR-011**: `/admin/products` MUST list all products, active and inactive, with search (name, slug
  or SKU), filters (category, active, featured, low stock), sorting (newest, name A–Z / Z–A, price
  low–high / high–low) and paging (20 per page), all kept in the address. Each row: image, name,
  category, price, active and featured markers, variant count, total stock and a low-stock marker.
- **FR-012**: The create and edit forms MUST have name (2–200), optional slug (slug form, up to
  200, not `filters`), description (up to 2000), price (above 0, up to 1,000,000, at most 2
  decimals), category (child categories only) and featured, checked in the browser with the API's
  rules. On create, the slug that will be generated from the name MUST be previewed when no slug
  is typed. On edit, the slug field MUST start with the product's current slug and send it on
  every save, so the store link changes only when the admin types a new slug; if the admin clears
  the field, the page MUST say the current slug is kept (the API keeps it when no slug is sent).
- **FR-013**: API errors on these forms (`slugAlreadyExists`, the reserved `filters`, field errors)
  MUST appear on the matching fields.
- **FR-014**: A new product MUST start inactive; after creating it, the admin MUST land on its
  edit page.
- **FR-015**: The edit page MUST show the details form, the variants section, the images section
  and an activate/deactivate control showing the current status.
- **FR-016**: Activating a product that has no variants or no images MUST show which of the two
  is missing (`productNotReady` details). Deactivating MUST first explain that the product
  disappears from the store at once.

**Variants and stock**

- **FR-017**: The variants section MUST list each variant's color, size, SKU and exact stock.
- **FR-018**: The admin MUST be able to add a variant by choosing a color and a size from the
  API's lookups and a starting stock (0–10,000). A duplicate color and size MUST show that the
  variant already exists.
- **FR-019**: Stock MUST be editable per variant (0–10,000). The save MUST send the version the
  page loaded. If the stock changed meanwhile (`stockChanged`), the admin MUST see the current
  stock and be able to apply their number again on purpose (using the new version); their value
  is never applied silently over a change they did not see.
- **FR-020**: Deleting a variant MUST ask for confirmation. `variantInUse` MUST explain that the
  variant was ordered and cannot be deleted. When the deleted variant was the last one of an
  active product, the admin MUST be told the product was deactivated.

**Images**

- **FR-021**: The images section MUST show the product's images grouped by color (and "no color"),
  marking the main image of each group and showing each image's display order.
- **FR-022**: The admin MUST be able to upload one image at a time with an optional color (only
  colors the product has variants in) and a "make main" option. The file MUST go from the browser
  to the store's server, which forwards it to the API.
- **FR-023**: Before sending, the browser MUST check the type (JPEG, PNG or WebP) and the size (up
  to 5 MB). The API's own check (`invalidImage`, which looks at the content) MUST be shown too.
  A file over the store's request limit MUST get a friendly message, not a framework error.
- **FR-024**: The admin MUST be able to make an image the main one, change its display order
  (1–1,000), and delete it after confirming. Deleting the last image of an active product MUST
  tell the admin the product was deactivated.
- **FR-025**: Uploaded images MUST be shown through the store like seed images, in the admin area
  and on the store's pages.

**Categories**

- **FR-026**: `/admin/categories` MUST show the category tree with each category's slug.
- **FR-027**: The admin MUST be able to create a top-level category or a child of a top-level
  category (name 2–100). Child categories MUST never be offered as parents. The slug that will be
  generated (parent slug + name for a child) MUST be previewed.
- **FR-028**: The admin MUST be able to rename a category; the page MUST say the slug stays.
- **FR-029**: Deleting a category MUST ask for confirmation; `categoryInUse` MUST explain that it
  still has products or subcategories.

**Orders**

- **FR-030**: `/admin/orders` MUST list all orders newest first, 20 per page, with filters for
  status, search (order number or customer email) and a created-date range in Cairo dates, all
  kept in the address. Each row: order number, date, customer name and email, status, item count,
  total.
- **FR-031**: `/admin/orders/[id]` MUST show the customer's name, email and phone, the shipping
  details, notes, items with their snapshot names and prices, subtotal, shipping fee, total,
  status, and created and updated dates. An unknown or malformed id MUST show the 404 page.
- **FR-032**: Only the API's allowed next statuses MUST be offered, as buttons labelled Confirm,
  Ship, Deliver and Cancel. Cancel MUST ask for confirmation and say the stock will be returned.
- **FR-033**: `invalidStatusTransition` MUST show a message and the page MUST show the current
  status and its allowed actions; `orderConflict` MUST show "Please try again".

**Store-side settings**

- **FR-034**: The store's image settings MUST allow the API's uploaded images (`/images/uploads/`)
  as well as the seed images (`/images/products/`).
- **FR-035**: The upload path through the store's server MUST accept files up to 5 MB plus form
  overhead.

**Quality**

- **FR-036**: Unit and component tests MUST run against a fake API and cover every form, the stock
  conflict flow, the upload checks, the status buttons and the error mappings; changed code MUST
  reach at least 80% line and branch coverage.
- **FR-037**: End-to-end tests MUST run against the real local backend on the freshly reset e2e
  database (006). They MUST use unique product and category names, and order tests MUST use orders
  placed by newly registered customers, so tests never depend on each other or on other specs. All
  005 and 006 end-to-end tests MUST keep passing, including the network check.
- **FR-038**: No backend code is changed in this feature, and no new dependency is added without
  approval.

### Key Entities

- **Dashboard statistics**: range (from, to), revenue, total orders, orders per status, best
  sellers (product, units sold), low-stock variants (product name, color, size, SKU, stock).
- **Admin product**: id, name, slug, description, price, category (with parent), active, featured,
  created date, variants and images; in lists also variant count, total stock, main image and a
  low-stock flag.
- **Variant (admin)**: id, color, size, SKU, exact stock and a version token used to detect
  concurrent stock changes.
- **Product image**: id, URL, color (optional), display order, main flag.
- **Category (admin)**: id, name, slug, parent (top-level categories have none).
- **Lookups**: colors, sizes (in display order) and the category tree, used by the forms.
- **Admin order**: number, status, dates, customer (name, email, phone), shipping details, notes,
  item snapshots, totals, and the allowed next statuses; in lists also item count.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 13 acceptance criteria supplied with this feature pass against the 001 seed data
  (mapped in the quality checklist).
- **SC-002**: An admin can create a product, add a variant and an image, and make it visible in the
  store in under 3 minutes.
- **SC-003**: 0 admin stock edits overwrite a change made after the admin loaded the page without
  the admin confirming it again.
- **SC-004**: The dashboard's figures match the store's data for the chosen range in 100% of the
  tested ranges.
- **SC-005**: 0 browser requests go to the API's host and 0 tokens are readable by browser scripts
  in the tested admin journeys.
- **SC-006**: 100% of invalid uploads (wrong type, over 5 MB) are refused with a message and add
  nothing.
- **SC-007**: Every order status change offered in the admin area is accepted by the API
  (0 offered actions that the API refuses on an unchanged order).
- **SC-008**: Changed frontend code has at least 80% line and branch coverage, and all 005 and 006
  tests keep passing.

## Assumptions

- The backend from 001–004 is finished and unchanged; the admin contract is
  `specs/004-backend-admin/contracts/api.md`.
- The API's dashboard low-stock list gives a variant's SKU but not its product id. Because the
  admin product search matches SKUs, a low-stock variant links to the admin product list searched
  by that SKU, which shows exactly its product (FR-010); no backend change.
- "5 MB" is the API's limit of 5 MiB (5 × 1024 × 1024 bytes).
- The slug preview follows the API's documented rule (lowercase, letters and digits, words joined
  by single `-`; a child category's slug starts with its parent's slug). The API remains the
  authority; the saved slug is the one shown afterwards.
- Lists of products and orders show 20 per page, the API's default.
- The low-stock threshold is the API's setting (3 by default); the frontend never sets it.
- The dashboard's best sellers and revenue follow the API's rules (revenue counts Delivered orders,
  best sellers count non-cancelled orders; constitution Business Rules).
- Seeded products whose images are seed files can still get uploaded images; deleting a seed image
  never removes the seed file (API rule).
- The admin account is the seeded `admin@store.local`; its password comes from the developer's
  secrets.
- Issue #11 tracks 005–007; this is its last feature, so this PR uses `Closes #11`.

## Dependencies

- 004-backend-admin: lookups, products, variants, images, categories, orders and dashboard
  endpoints and their error codes.
- 005-frontend-store: app shell, BFF API client and session cookies, route rules for `/admin`,
  money and date helpers, error mapping, image settings, test setup and the e2e network check.
- 006-frontend-shopping: e2e database reset, newly registered customers and order placement used
  by the order tests, confirmation dialog component.
- Constitution v1.8.3: III (BFF), IV (stock concurrency), V (Cairo dates, order snapshots),
  Business Rules (order statuses, cancel returns stock, low-stock threshold, featured products).

## Out of Scope

- Creating admin accounts or changing roles; product deletion; moving categories between parents;
  bulk imports; editing order contents; image cropping or resizing; deployment.
- Any backend change, including adding the product id to the dashboard's low-stock list.
