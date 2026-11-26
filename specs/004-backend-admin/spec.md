# Feature Specification: Backend Admin — Catalog, Orders & Dashboard

**Feature Branch**: `feat/004-backend-admin`

**Created**: 2026-11-26

**Status**: Draft

**Input**: User description: "Backend admin for the online clothing & shoes store: product, variant,
image and category management, order management with status changes, and the dashboard. Backend
only; no frontend work. Builds on 001-database, 002-backend-core and 003-backend-shopping."
(The full description, the 13 acceptance criteria and the out-of-scope list supplied by the
developer are reproduced in the requirements below.)

**Tracking**: GitHub issue #8 (whole feature). Commit work items use `#F004-T0xx`; the PR
description includes `Closes #8` (constitution 1.7.5).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin builds a sellable product (Priority: P1)

The store owner creates a product, adds its color/size variants with stock, uploads its images and
activates it, so customers can find and buy it. Until it is ready, it stays hidden.

**Why this priority**: adding products is the store owner's core task; without it the catalog is
frozen at the seed data.

**Independent Test**: as the admin, create a product, add a variant, upload an image, activate it,
and check the public catalog.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** the admin creates "Test Hoodie" in `men-t-shirts` without a
   slug, **Then** the response is 201 with slug `test-hoodie` and the product is inactive.
2. **Given** Test Hoodie exists, **When** another product named "Test Hoodie" is created, **Then**
   the response is 409 `slugAlreadyExists`.
3. **Given** the seeded store, **When** a product is created with slug `filters`, or in the
   top-level category `men`, **Then** the response is 400.
4. **Given** Test Hoodie with no variants or images, **When** the admin activates it, **Then** the
   response is 409 `productNotReady`.
5. **Given** Test Hoodie, **When** the admin adds Black/M with stock 10, **Then** the variant is
   created with SKU `P` + the product id (at least 3 digits) + `-BLACK-M` (e.g. `P019-BLACK-M`).
6. **Given** Black/M exists on Test Hoodie, **When** Black/M is added again, **Then** the response
   is 409 `variantAlreadyExists`.
7. **Given** Test Hoodie has Black/M and the admin uploads one image, **When** the admin activates
   it, **Then** activation succeeds and the product appears in the public product list and
   details.

---

### User Story 2 - Admin moves orders through their statuses (Priority: P1)

The store owner sees all customers' orders, opens one with the customer's contact and shipping
details, and moves it Pending → Confirmed → Shipped → Delivered, or cancels it while it is Pending
or Confirmed. Cancelling returns the stock.

**Why this priority**: without it, every order stays Pending forever and no revenue is ever
counted (revenue counts Delivered orders only).

**Independent Test**: as the admin, list and filter the seeded orders and change their statuses;
check the stock after cancelling.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** the admin lists orders, **Then** all 8 seeded orders are
   included, newest first.
2. **Given** the seeded store, **When** filtering by status Pending, **Then** exactly ORD-0007 and
   ORD-0008 return.
3. **Given** ORD-0007 (Pending), **When** the admin moves it to Confirmed, then Shipped, then
   Delivered, **Then** each step succeeds, each updates the order's updated date, and the order
   ends Delivered.
4. **Given** ORD-0008 (Pending), **When** the admin moves it to Delivered, **Then** the response is
   409 `invalidStatusTransition` and nothing changes.
5. **Given** ORD-0006 (Confirmed), **When** the admin cancels it, **Then** it becomes Cancelled and
   every item's quantity returns to its variant's stock.
6. **Given** ORD-0001 (Delivered), **When** the admin cancels it, **Then** the response is 409
   `invalidStatusTransition` and no stock changes.
7. **Given** ORD-0008 (Pending), **When** the demo customer cancels it at the same moment the admin
   confirms it, **Then** exactly one succeeds and the other gets 409 (`orderCannotBeCancelled` or
   `invalidStatusTransition`); the order ends either Cancelled with its stock returned once, or
   Confirmed with stock unchanged.

---

### User Story 3 - Admin keeps stock right without overwriting sales (Priority: P1)

The store owner corrects a variant's stock. If a customer bought (or cancelled) that variant since
the admin loaded it, the admin's number is refused, so a sale is never silently overwritten.

**Why this priority**: wrong stock causes overselling or lost sales (constitution IV); this is the
admin side of the inventory rule.

**Independent Test**: load a variant, change its stock through a checkout, then save a new stock
value with the old and the new version token.

**Acceptance Scenarios**:

1. **Given** the admin loaded a variant with stock 10, **When** a customer checks out 2 of it and
   the admin then saves stock 15 with the old version token, **Then** the response is 409
   `stockChanged` with current stock 8 and the stock stays 8.
2. **Given** that refusal, **When** the admin saves 15 with the current version token, **Then** the
   stock becomes 15.
3. **Given** a seeded variant that appears in an order, **When** the admin deletes it, **Then** the
   response is 409 `variantInUse`.
4. **Given** Test Hoodie (active) whose only variant is in a customer's cart and was never ordered,
   **When** the admin deletes that variant, **Then** it is deleted, removed from the cart, and Test
   Hoodie becomes inactive.

---

### User Story 4 - Admin manages product details and images (Priority: P2)

The store owner browses all products (including inactive ones), edits details and prices, marks
products featured, activates or deactivates them, and manages their images.

**Why this priority**: needed to run the store day to day, but a store can sell with the products
from User Story 1.

**Independent Test**: list, filter and edit products; upload, change and delete images; check the
public catalog and the files on disk.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** the admin lists products, **Then** all 18 seeded products
   return.
2. **Given** the admin deactivates one seeded product, **When** listing again, **Then** the admin
   list still shows 18 while the public list shows 17.
3. **Given** a product, **When** the admin uploads a 100 KB PNG, **Then** the response is 201 and
   the file is served at the returned URL.
4. **Given** a product, **When** the admin uploads a text file renamed to `.jpg`, or a 6 MB image,
   **Then** the response is 400 `invalidImage` and nothing is stored.
5. **Given** a seeded product's image, **When** the admin deletes it, **Then** the record is
   removed and its file stays on disk.
6. **Given** a product in some customers' carts, **When** the admin changes its price, **Then** the
   carts show the new price and existing orders keep their original price.

---

### User Story 5 - Admin organizes categories (Priority: P2)

The store owner adds, renames and removes categories, with at most one level of nesting.

**Why this priority**: the seeded categories are enough to start; new ones are needed as the
catalog grows.

**Independent Test**: create, rename and delete categories under and beside the seeded ones.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** the admin creates "Hoodies" under Men, **Then** the
   response is 201 with slug `men-hoodies`.
2. **Given** the seeded store, **When** the admin creates a category under `men-t-shirts`, **Then**
   the response is 400.
3. **Given** the seeded store, **When** the admin deletes Men, **Then** the response is 409
   `categoryInUse`.
4. **Given** the new empty Hoodies, **When** the admin deletes it, **Then** it is deleted.
5. **Given** Hoodies, **When** the admin renames it, **Then** its name changes and its slug stays
   `men-hoodies`.

---

### User Story 6 - Admin sees the dashboard (Priority: P2)

The store owner sees revenue, order counts per status, best sellers and low-stock variants for a
date range.

**Why this priority**: helps the owner decide what to restock and how the store is doing; not
needed to sell.

**Independent Test**: call the dashboard on the seed data with the default and custom ranges.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** the admin opens the dashboard without a range, **Then** it
   covers the last 30 days and returns revenue 5,200, 8 orders, and the seeded counts per status,
   best sellers and low-stock list.
2. **Given** a range longer than 366 days, or `from` after `to`, **When** the dashboard is
   requested, **Then** the response is 400.

---

### User Story 7 - Only admins reach the admin area (Priority: P3)

Every admin endpoint is closed to anonymous callers and customers.

**Why this priority**: a guard on all stories (constitution III: role-based authorization on every
admin endpoint).

**Independent Test**: call every admin endpoint without a token and with the demo customer's token.

**Acceptance Scenarios**:

1. **Given** no token, **When** calling any admin endpoint, **Then** the response is 401.
2. **Given** the demo customer's token, **When** calling any admin endpoint, **Then** the response
   is 403 `forbidden`.

---

### Edge Cases

- Unknown product, variant, image, category or order id in the path: 404 (`productNotFound`,
  `variantNotFound`, `imageNotFound`, `categoryNotFound`, `orderNotFound`).
- A name that produces an empty slug (e.g. only symbols): 400.
- A given product slug that is not in slug form (lowercase letters, digits and single `-`): 400.
- Moving a product to a top-level category on update: 400, same as create.
- Activating an already active product, or deactivating an inactive one: succeeds, nothing changes.
- Deactivating a product is always allowed, even with no variants or images.
- Stock outside 0–10,000, or a missing version token: 400.
- A variant that is ordered by a checkout at the same moment it is deleted: one of them wins; the
  delete returns 409 `variantInUse` rather than an error 500 if the order is saved first.
- Deleting the last variant of a color leaves that color's images in place; deleting the last
  variant of an inactive product leaves it inactive.
- Uploading with no file, an empty file, a declared image type whose content is not JPEG/PNG/WebP,
  or exactly 5 MB + 1 byte: 400 `invalidImage`. Exactly 5 MB is accepted.
- Uploading an image with a color the product's variants do not use: 400.
- Deleting the only image of a color that was main: no image is promoted for that color.
- Setting an image as main clears the main flag of the previous main image of the same product and
  color (or of the same product's general images when it has no color).
- Two admins (or two tabs) changing the same order at the same moment: exactly one change wins;
  the other is re-checked against the new status and gets 409 if no longer allowed.
- Order status request with the current status, Pending as the target, or an unknown status: 409
  `invalidStatusTransition` for a known status, 400 for an unknown value.
- Order list or product list page beyond the last: empty list with correct totals; page size above
  100: 400.
- Dashboard with `from` equal to `to`: 400. Exactly 366 days: accepted.
- A category rename that would leave the name outside 2–100 characters: 400.

## Requirements *(mandatory)*

### Functional Requirements

**Access**

- **FR-001**: Every endpoint in this feature MUST be under `/api/admin` and require a logged-in
  user with role Admin: 401 without a valid token, 403 `forbidden` for any other role.
- **FR-002**: Admins MUST log in through the existing login endpoint. This feature MUST NOT create
  admin accounts or change roles.

**Lookups**

- **FR-003**: `GET /api/admin/lookups` MUST return all colors (id, name, hex) and all sizes (id,
  name, display order), each in display order (colors by name), and the full category tree (each
  category's id, name and slug, top-level categories with their children).

**Products**

- **FR-004**: `GET /api/admin/products` MUST return all products, active and inactive, with: search
  (name, slug or any variant SKU, case-insensitive, contains), filters (category id, active,
  featured, has low stock), sorting (newest first; name or price, ascending or descending; from a
  fixed set of options), and paging (page default 1, page size default 20, maximum 100). Each item:
  id, name, slug, category (id and name), price, active, featured, variant count, total stock, main
  image URL (same rule as the public catalog), and whether any variant has low stock.
- **FR-005**: A variant has low stock when its stock is from 1 to the configured threshold
  (`Shop:LowStockThreshold`, default 3), the same rule as the dashboard.
- **FR-006**: `GET /api/admin/products/{id}` MUST return everything needed to edit the product:
  id, name, slug, description, price, category (id, name, parent), active, featured, created date,
  every variant (id, color, size, SKU, exact stock, version token), and every image (id, URL, color
  or none, display order, main flag).
- **FR-007**: `POST /api/admin/products` MUST accept name (2–200), optional slug, description (up
  to 2000), price (greater than 0, up to 1,000,000, at most 2 decimal places), category id and
  featured flag, and return 201 with the product details (FR-006). A new product MUST start
  inactive.
- **FR-008**: The category MUST exist and be a child category (never Men, Women, Shoes or another
  top-level category); otherwise 400.
- **FR-009**: When no slug is given, it MUST be generated from the name: lowercase, letters and
  digits only, words joined by single `-`. A given slug MUST already be in that form (up to 200).
  The slug MUST be unique among all products (409 `slugAlreadyExists`) and MUST NOT be `filters`
  (400), which the public route `/api/products/filters` reserves.
- **FR-010**: `PUT /api/admin/products/{id}` MUST accept the same fields with the same rules. The
  active flag is not changed here. A price change applies to carts at once (they always show the
  current price) and never to existing orders (they keep their snapshot).
- **FR-011**: `PATCH /api/admin/products/{id}/status` MUST activate or deactivate the product.
  Activation MUST require at least one variant and at least one image (409 `productNotReady`).
  Deactivation hides the product from the public catalog immediately, and carts show its items as
  unavailable (003 behavior).
- **FR-012**: Products MUST NOT be deletable through the API (constitution V).

**Variants and stock**

- **FR-013**: `POST /api/admin/products/{id}/variants` MUST accept color id, size id and stock
  (0–10,000) and return 201 with the variant (as in FR-006). Unknown color or size: 400. A second
  variant with the same color and size on the same product: 409 `variantAlreadyExists`.
- **FR-014**: The SKU MUST be generated as `P` + product id padded to at least 3 digits + `-` +
  color name + `-` + size name, uppercase, with characters other than letters and digits removed (e.g. `P019-BLACK-M`, `P019-WHITE-42`).
  Seeded SKUs keep their 001 format.
- **FR-015**: `PUT /api/admin/variants/{id}` MUST accept a new stock value (0–10,000) and the
  variant's version token. If the stock changed since that token (a checkout, a cancel or another
  admin update), the update MUST be refused with 409 `stockChanged` including the current stock and
  current version token, and nothing changes. It MUST NOT retry automatically. On success it
  returns the variant with its new version token.
- **FR-016**: `DELETE /api/admin/variants/{id}` MUST succeed only if the variant appears in no
  order (409 `variantInUse` otherwise). In one transaction it removes the variant, removes it from
  every cart, and, if it was the product's last variant and the product is active, deactivates the
  product. Returns 204.

**Images**

- **FR-017**: `POST /api/admin/products/{id}/images` MUST accept a multipart upload of one file,
  with an optional color id and a main flag, and return 201 with the image (id, URL, color, display
  order, main flag).
- **FR-018**: The file MUST be JPEG, PNG or WebP as shown by its content (not its name or declared
  type), non-empty, and at most 5 MB; otherwise 400 `invalidImage`.
- **FR-019**: The file MUST be saved under a generated name (never the uploaded name) in a
  configurable uploads folder that is never tracked by version control (production points it
  outside the deployed files, so a redeploy keeps the uploads), and MUST be
  served publicly at `/images/uploads/<file>`.
- **FR-020**: The color, when given, MUST be one used by the product's variants (400 otherwise).
- **FR-021**: Each product + color (or product + no color) MUST have at most one main image.
  Setting an image as main clears the previous main image of that group. The first image of a group
  becomes main even when the flag is not set, so every group with images has a main image.
- **FR-022**: A new image MUST get the next display order in its group (last), capped at the
  maximum display order (1,000).
- **FR-023**: `PATCH /api/admin/images/{id}` MUST change the main flag and/or the display order
  (1–1,000). Setting main to true moves the main flag to this image (FR-021); setting it to false
  on the group's current main image is refused with 400 (another image must be made main instead).
- **FR-024**: `DELETE /api/admin/images/{id}` MUST delete the record, and the file only when it is
  an uploaded file (under `/images/uploads/`); seed image files MUST NEVER be deleted from disk. If
  the image was main, the next image of its group (lowest display order, then id) becomes main. If
  it was the product's last image and the product is active, the product is deactivated in the
  same transaction. Returns 204.
- **FR-025**: If saving the record fails after the file was written, the file MUST be removed; if
  deleting the file fails after the record was deleted, the record stays deleted and the failure
  is logged (ids only).

**Categories**

- **FR-026**: `POST /api/admin/categories` MUST accept a name (2–100) and an optional parent id and
  return 201 with the category (id, name, slug, parent id). The parent MUST exist and be a
  top-level category (400 otherwise): one level of nesting only (001 FR-005).
- **FR-027**: The slug MUST be generated like the seed: from the name for a top-level category
  (`accessories`), and the parent's slug + `-` + the name for a child (`men-hoodies`), using the
  slug rule of FR-009. It MUST be unique among categories (409 `slugAlreadyExists`).
- **FR-028**: `PUT /api/admin/categories/{id}` MUST change only the name (2–100); the slug and the
  parent never change.
- **FR-029**: `DELETE /api/admin/categories/{id}` MUST succeed only when the category has no
  products (active or inactive) and no child categories (409 `categoryInUse`). Returns 204.

**Orders**

- **FR-030**: `GET /api/admin/orders` MUST return all customers' orders, newest first, with filters:
  status, search (order number or customer email, case-insensitive, contains), created date range
  (`from` inclusive, `to` exclusive, UTC, `from` before `to`), and paging (page default 1, page size
  default 20, maximum 100). Each item: id, order number, status, customer name and email, item
  count, total, created date.
- **FR-031**: `GET /api/admin/orders/{id}` MUST return the full order: number, status, created and
  updated dates, customer name, email and phone, shipping details, notes, items (snapshot fields,
  quantity, line total), subtotal, shipping fee, total, and the allowed next statuses.
- **FR-032**: `PATCH /api/admin/orders/{id}/status` MUST accept a target status. Allowed
  transitions are owned by the domain `Order`: Pending → Confirmed → Shipped → Delivered, and
  Cancelled from Pending or Confirmed. Any other target, including the current status, MUST return
  409 `invalidStatusTransition`. Returns the updated order (FR-031).
- **FR-033**: Every status change MUST update the order's updated date. Cancelling MUST return
  every item's quantity to its variant's stock in the same transaction, exactly like the customer
  cancel in 003.
- **FR-034**: Status changes MUST use the order's concurrency token (and the variants' tokens when
  stock is returned), with the same 3-attempt retry as 003: on a conflict the order is re-read and
  the transition re-checked. If the transition is no longer allowed, 409 `invalidStatusTransition`;
  if all attempts conflict, 409 `orderConflict`. A customer cancel and an admin change at the same
  moment MUST never both succeed, and stock is returned at most once.
- **FR-035**: The customer rules of 003 MUST stay unchanged (a customer cancels only Pending
  orders).

**Dashboard**

- **FR-036**: `GET /api/admin/dashboard?from=&to=` MUST call the 001 statistics procedure with the
  range (UTC, `from` inclusive, `to` exclusive) and the low-stock threshold from configuration
  (`Shop:LowStockThreshold`, default 3), never from the request.
- **FR-037**: Without a range, the dashboard MUST cover the last 30 days up to now. `from` MUST be
  before `to` and the range at most 366 days (400 otherwise). Giving only one of `from`/`to` uses
  the default for the other.
- **FR-038**: The response MUST contain the same numbers as the procedure: revenue, order count,
  orders per status (all five, zeros included), best sellers, and low-stock variants.

**Cross-cutting**

- **FR-039**: Application files MUST follow the constitution's feature folder layout (`Requests/`,
  `Responses/`, `Validators/`, `Services/`).
- **FR-040**: Admin responses may contain customer personal data (name, email, phone, address);
  logs MUST NOT (ids, order numbers and counts only).
- **FR-041**: All times MUST come from the application's time provider, in UTC.
- **FR-042**: New error codes are defined once with the existing ones: `slugAlreadyExists`,
  `productNotReady`, `variantAlreadyExists`, `stockChanged`, `variantInUse`, `invalidImage`,
  `imageNotFound`, `categoryInUse`, `invalidStatusTransition`. Other 400s use the existing
  validation error with field errors.

**Regression**

- **FR-043**: All 001, 002 and 003 tests MUST still pass.

### Key Entities

- **Product** (from 001): category, name, unique slug, description, price, active and featured
  flags, created date. Created inactive by this feature; never deleted.
- **Product variant** (from 001): product, color, size (unique together), unique SKU, stock,
  version token. Stock is now also set by the admin, guarded by the version token.
- **Product image** (from 001): product, optional color, URL, display order, main flag. Uploaded
  images live under `/images/uploads/`; seed images under `/images/products/`.
- **Category** (from 001): name, unique slug, optional top-level parent.
- **Order** (from 001/003): status with domain-owned transitions, updated date, concurrency token;
  now moved by the admin.
- **Dashboard statistics** (from 001): the procedure's result for a range and threshold.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 13 acceptance criteria from the description pass as automated tests against the
  001 seed data.
- **SC-002**: The admin can take a new product from nothing to visible in the public catalog in 4
  calls (create, add variant, upload image, activate).
- **SC-003**: In every concurrent test (admin stock update vs. checkout, admin status change vs.
  customer cancel), 0 sales are overwritten, stock is returned at most once, and no request fails
  with an error 500.
- **SC-004**: 100% of admin endpoints return 401 without a token and 403 with a customer token.
- **SC-005**: No seed image file is ever deleted from disk, and 0 uploaded files are kept under
  their original name.
- **SC-006**: No log line written by this feature contains a customer's name, email, phone or
  address.
- **SC-007**: Each admin call feels instant on the local machine (under 1 second; image upload of
  5 MB under 2 seconds).

## Assumptions

- Unknown or top-level category ids in a product body, unknown color or size ids in a variant
  body, and an image color not used by the product's variants are 400 validation errors (the body
  is wrong), not 404s. Path ids that do not exist are 404.
- On `PUT /api/admin/products/{id}`, an omitted slug keeps the current slug (it is not regenerated
  from the new name), so store links don't break; a given slug follows FR-009.
- Description is optional (empty allowed).
- Product names need not be unique; only slugs are.
- Product edits (other than stock) have no concurrency token: the last save wins.
- "Has low stock" excludes out-of-stock variants (stock 0), matching the dashboard procedure.
- Sorting "newest" is by created date, then id; "name" and "price" break ties by id.
- Image groups are product + color, or product + no color for general images; FR-021 to FR-024
  apply per group. The public catalog's main image rule (002 FR-039) is unchanged.
- Uploaded images are served the same way as seed images (public, cacheable). The uploads folder
  location comes from configuration with a default outside the source tree.
- Image deletion does not change the display order of the remaining images.
- Category names need not be unique; only slugs are. Renaming a top-level category does not change
  its children's slugs.
- The status change body names the target status (Confirmed, Shipped, Delivered or Cancelled).
- Admin cancel uses the domain rule (Pending or Confirmed); the customer's Pending-only rule
  (003 FR-025) stays an application rule for the customer endpoint.
- Tests that change shared seed data (orders, stock, products) use their own database, as in 003.

## Dependencies

- 001-database: schema, version tokens on variants and orders, the statistics procedure, seed data
  (18 products, 8 orders, 37 images, 9 child categories).
- 002-backend-core: authentication and roles, error shape, validation helper, public catalog rules
  (main image, active-only), image serving, `TimeProvider`, API test fixtures.
- 003-backend-shopping: cart behavior for inactive products and price changes, checkout and cancel
  stock changes, the 3-attempt retry, `orderConflict`.
- Constitution v1.7.5: Clean Architecture (I), Security (III), Inventory & Concurrency (IV), Data
  Integrity (V), Business Rules (order statuses, low-stock threshold, dashboard rules).

## Out of Scope

- Creating admin accounts or changing roles.
- Product deletion; moving categories between parents; bulk imports.
- Editing order contents or shipping details.
- Image resizing or other image processing.
- Frontend.
