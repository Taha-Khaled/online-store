# Feature Specification: Frontend Shopping — Cart, Checkout & Customer Orders

**Feature Branch**: `feat/006-frontend-shopping`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Frontend shopping for the online clothing & shoes store: the guest
cart, the customer cart, merging on login, checkout, order confirmation, and the customer's orders
with cancel. Frontend only; no backend changes. Builds on 005-frontend-store and uses the 003
backend API." (The full description, the 12 acceptance criteria and the out-of-scope list supplied
by the developer are reproduced in the requirements below.)

**Tracking**: GitHub issue #11, shared with 005 and 007. Commit work items use `#F006-T0xx`; the PR
description uses `Refs #11` (not `Closes #11`), because 007 follows under the same issue.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitor fills a cart without an account (Priority: P1)

A visitor picks a color and size on a product page, adds it to the cart, sees the header count go
up at once, and opens the cart to see current names, prices, availability and a subtotal. The cart
survives reloads and is the same in every tab.

**Why this priority**: most shoppers start as visitors; without a guest cart nothing can be bought
before signing up.

**Independent Test**: with the seeded store and no login, add variants on product pages, reload,
open a second tab, and open `/cart`.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** a visitor adds Basic Ribbed Top White/S ×2, **Then** the
   header shows 2, and `/cart` shows the line and a subtotal of 600 with a note that shipping is
   added at checkout. *(AC 1)*
2. **Given** that guest cart, **When** the visitor reloads the page or opens the store in a second
   tab, **Then** the same count is shown; **When** the cart changes in one tab, **Then** the other
   tab's count follows. *(AC 2)*
3. **Given** Classic Cotton T-Shirt Black/M (only 1 can be bought), **When** a visitor adds it
   twice, **Then** the quantity stays at 1 and a message explains the limit. *(AC 3)*
4. **Given** no color or size chosen yet, **When** the visitor looks at the product page, **Then**
   the add-to-cart action cannot be used.
5. **Given** a guest cart line whose product was deactivated, or whose variant went out of stock or
   below the cart quantity, **When** the visitor opens `/cart`, **Then** the line shows a clear
   message, is not counted in the subtotal, and can be removed.
6. **Given** a guest cart, **When** the visitor changes a quantity, removes a line, or clears the
   cart after confirming, **Then** the cart page and header count update at once.

---

### User Story 2 - Customer keeps the cart after logging in (Priority: P1)

A visitor with a guest cart logs in or registers. The guest lines move into their server cart, the
browser copy is removed, and they are told about anything that could not be added or was reduced.
A logged-in customer adds to and edits the server cart directly.

**Why this priority**: losing the cart at login would break the path to checkout.

**Independent Test**: fill a guest cart, log in (and separately register), and compare the server
cart, browser storage and header count; then add, change and remove lines as a customer.

**Acceptance Scenarios**:

1. **Given** a visitor with a guest cart, **When** they log in, **Then** the lines are in the server
   cart, browser storage no longer holds them, and the header shows the same count. *(AC 4)*
2. **Given** a visitor with a guest cart, **When** they register, **Then** the same merge happens
   for the new account.
3. **Given** a guest cart with a line that is out of stock or no longer sold, **When** the visitor
   logs in, **Then** after landing they see a short summary naming each skipped or reduced product
   and why.
4. **Given** the merge fails (e.g. the API is unreachable for that call), **When** the visitor logs
   in, **Then** the login still succeeds and the guest cart stays in the browser, to be merged on
   the next login.
5. **Given** a logged-in customer on a product page, **When** they add a variant, **Then** it is
   added to the server cart and the header count updates; **When** the API refuses it (quantity
   limit, not enough stock with the amount still available, cart full, product no longer sold),
   **Then** a friendly message is shown next to the button.
6. **Given** a customer's cart, **When** they open `/cart`, **Then** they see each line with its
   status, the subtotal, shipping fee and total, and the checkout button is enabled only when the
   cart can be checked out.

---

### User Story 3 - Customer checks out with cash on delivery (Priority: P1)

A customer opens checkout, reviews the cart, enters shipping details and places the order. They
see a confirmation with the order number, total, shipping details and items, and their cart is
empty.

**Why this priority**: this is the store's revenue path.

**Independent Test**: as a newly registered customer, fill the cart, check out with valid and
invalid details, and with a cart that changed in the meantime.

**Acceptance Scenarios**:

1. **Given** a visitor (with or without a guest cart), **When** they open `/checkout`, **Then**
   they are sent to login, and after logging in they land on `/checkout` with their merged cart.
   *(AC 5)*
2. **Given** a customer whose cart holds Basic Ribbed Top White/S ×2, **When** they check out with
   valid shipping details, **Then** the confirmation shows an ORD number after ORD-0008, total 650
   and the items; the cart is empty and the header count is 0. *(AC 6)*
3. **Given** a customer on the checkout page whose cart line became unavailable meanwhile, **When**
   they place the order, **Then** they stay on the page, see which item changed and what can still
   be bought, get a link back to the cart, and no order is created. *(AC 7)*
4. **Given** a customer with an empty cart, **When** they open `/checkout`, **Then** they are sent
   to `/cart` with a message. *(AC 11)*
5. **Given** a cart that cannot be checked out (any line not available), **When** the customer
   opens `/checkout`, **Then** they are sent to `/cart` with a message.
6. **Given** invalid shipping details (e.g. a missing city, a phone with letters), **When** the
   customer submits, **Then** each problem is shown on its field, using the same rules as the API.
7. **Given** the customer clicks "Place order" twice quickly, **When** the order is being placed,
   **Then** the button is disabled and only one order is created.
8. **Given** the API reports a temporary conflict, **When** placing the order, **Then** a "Please
   try again" message is shown and the form keeps what was typed.

---

### User Story 4 - Customer sees and cancels their orders (Priority: P2)

A customer opens their orders from the account page, sees them newest first, opens one with its
details, and cancels it while it is still Pending.

**Why this priority**: completes the shopping experience but is not needed to place an order.

**Independent Test**: as a newly registered customer with placed orders, list and open orders and
cancel a Pending one; as the demo customer, open a Confirmed order.

**Acceptance Scenarios**:

1. **Given** a customer with orders, **When** they open `/account/orders`, **Then** their orders
   are listed newest first, 10 per page, with order number, date in Cairo time, status label, item
   count and total; **When** they open one, **Then** its details are shown. *(AC 8)*
2. **Given** a Pending order, **When** the customer cancels it and confirms, **Then** the page
   shows Cancelled and the cancel button disappears. *(AC 9)*
3. **Given** a Confirmed (or Shipped, Delivered, Cancelled) order, **When** the customer opens it,
   **Then** no cancel button is shown. *(AC 9)*
4. **Given** an order whose status changed after the page was loaded, **When** the customer
   cancels it, **Then** a message explains it can no longer be cancelled and the page shows the
   current status.
5. **Given** another customer's order id or an unknown id, **When** a customer opens it, **Then**
   the "page not found" page is shown.
6. **Given** a logged-in customer, **When** they open `/account`, **Then** it links to their
   orders.

---

### User Story 5 - Admins never see a cart (Priority: P3)

An admin browsing the store sees no cart icon and no add-to-cart action.

**Why this priority**: a guard; the API already refuses shopping for admins.

**Independent Test**: log in as the admin and open the home page and a product page.

**Acceptance Scenarios**:

1. **Given** a logged-in admin, **When** they open any store page or a product page, **Then** no
   cart icon and no add-to-cart action is shown. *(AC 10)*
2. **Given** a logged-in admin, **When** they open `/cart` or `/checkout`, **Then** they are sent
   to `/admin`.

---

### Edge Cases

- Browser storage holds a guest cart that is malformed, edited by hand, or over the limits (bad
  ids, quantities outside 1–5, more than 30 lines, duplicate variants): invalid entries are
  dropped, duplicates combined (capped at 5), and the cart is cut to 30 lines; the page never
  errors.
- Browser storage is unavailable (private mode, blocked): the guest cart works for the current page
  only and no error is shown.
- A guest adds a 31st different variant: refused with a "cart is full" message.
- A guest line's variant id no longer belongs to its product, or the product slug no longer
  exists: shown as unavailable.
- A guest line's quantity is above what can now be bought: shown as reduced with the amount still
  available; the visitor lowers it or removes it.
- The guest cart resolver is sent more than 30 lines, or invalid values: it refuses the request and
  the cart page shows a generic error with a way to clear the cart.
- An admin logs in with a guest cart in the browser: no merge is attempted and the guest cart is
  left as it is.
- A customer's session ends while on the cart or checkout page: the next cart action sends them to
  login (005 rules) and back.
- The merge reports reduced or skipped lines for a variant whose product name is unknown to the
  browser copy: the summary names it as "an item" with the reason.
- `/account/orders` with an invalid or too-high page number: falls back to page 1, or shows the
  empty message with a way back to page 1.
- The confirmation page is reloaded or bookmarked: it shows the same order (the thank-you message
  only appears with the `placed` marker; without it, it is the normal order details page).
- Cancelling at the same moment the admin confirms the order: the customer sees the "can no longer
  be cancelled" message and the current status.
- The API returns an unexpected error on any shopping action: a friendly message is shown, the
  page stays usable, and no raw codes are shown.

## Requirements *(mandatory)*

### Functional Requirements

**Who has which cart**

- **FR-001**: A visitor's cart MUST be kept only in the browser's storage, holding per line the
  variant id, product slug and quantity (1–5), at most 30 lines. Nothing in it is trusted for
  prices, names or availability.
- **FR-002**: A logged-in customer's cart MUST be the server cart (003). The guest cart is not read
  or changed while a customer is logged in, except to merge it on login.
- **FR-003**: Admins MUST NOT see the cart icon or the add-to-cart action; `/cart` and `/checkout`
  send admins to `/admin`.

**Add to cart**

- **FR-004**: On the product page, the add-to-cart action MUST become usable only when a color and a
  size in stock are chosen, and MUST add the chosen quantity.
- **FR-005**: For visitors, adding MUST combine with an existing line for the same variant, capped
  at the variant's `maxQuantity` and at 5; when the cap is hit, the quantity stays at the cap and a
  message explains the limit. A 31st different line MUST be refused with a "cart is full" message.
  A short confirmation MUST be shown and the header count MUST update at once.
- **FR-006**: For customers, adding MUST go through the store's server to the API. The errors
  `maxQuantityExceeded`, `insufficientStock` (with the amount still available), `cartFull` and
  `variantNotFound` MUST be shown as friendly messages next to the button.

**Header cart count**

- **FR-007**: The header MUST show the number of units in the cart (the sum of line quantities).
- **FR-008**: For visitors the count MUST be read from browser storage in the browser and MUST stay
  in sync across tabs of the same browser.
- **FR-009**: For customers the count MUST come from the server cart when the page is rendered and
  MUST update after every cart action, checkout and merge.

**Showing the guest cart**

- **FR-010**: Because the browser never calls the API (constitution III) and the API has no
  "variants by id" lookup, the store's server MUST resolve the guest cart: the browser sends the
  guest lines (variant id, slug, quantity) to the store's server, which loads each distinct
  product's public details (at most 30) and returns, per line, the product name, color, size,
  current price, image, `maxQuantity` and a status (`available`, `quantityReduced`, `outOfStock`,
  `unavailable`), using the same rules as the server cart (003 FR-003). Unknown or inactive
  products, and variant ids not found in the product, are `unavailable`.
- **FR-011**: The resolver MUST validate its input (at most 30 lines, positive whole-number ids,
  valid slug format, quantity 1–5) and refuse anything else.
- **FR-012**: The guest cart MUST show the subtotal of `available` lines and a note that shipping
  is added at checkout. The shipping fee MUST never be hard-coded in the frontend.

**Cart page (`/cart`)**

- **FR-013**: `/cart` MUST serve visitors and customers. Each line MUST show image, name, color,
  size, price, a quantity control from 1 to `maxQuantity`, line total, a remove action, and a clear
  message for any line that is not available. Lines that cannot be bought at all only offer
  removal.
- **FR-014**: "Clear cart" MUST ask for confirmation before emptying the cart.
- **FR-015**: For customers, the page MUST show subtotal, shipping fee and total from the server
  cart, and the checkout button MUST be enabled only when the server says the cart can be checked
  out.
- **FR-016**: For visitors, the checkout button MUST lead to login with `returnUrl=/checkout`.
- **FR-017**: An empty cart MUST show an "empty cart" message with a link to keep shopping.
- **FR-018**: Messages passed to `/cart` from a redirect (empty cart, cart cannot be checked out)
  MUST be shown at the top of the page.

**Merge on login and registration**

- **FR-019**: The login and register forms MUST send the guest lines along with the credentials.
  After a successful login or registration as a customer, the store's server MUST merge them into
  the server cart (003 merge).
- **FR-020**: The guest cart MUST be removed from browser storage only after the merge succeeded.
  If the merge fails, the login or registration still succeeds and the guest cart stays, to be
  merged on the next login.
- **FR-021**: If the merge skipped or reduced lines, the customer MUST see, after landing, a short
  summary naming each product and the reason (no longer sold, out of stock, cart full, quantity
  reduced).
- **FR-022**: No merge is attempted when an admin logs in, or when the guest cart is empty.

**Checkout (`/checkout`)**

- **FR-023**: `/checkout` MUST be protected like `/account` (005 FR-012–FR-015): visitors are sent
  to `/login?returnUrl=/checkout` and back after login, with their guest cart merged on the way.
- **FR-024**: An empty cart, or a cart that cannot be checked out, MUST send the customer to
  `/cart` with a message.
- **FR-025**: The page MUST show the cart summary (read-only lines, subtotal, shipping fee, total)
  and a shipping form: full name (prefilled from the account), phone, city, address line and
  optional notes, validated in the browser with the API's rules (003 FR-014: name 2–100; phone up to
  20, digits with an optional leading `+`; city 2–100; address line 5–300; notes up to 500). The
  page MUST state that payment is cash on delivery only.
- **FR-026**: Placing the order MUST go through the store's server. While it runs, the button MUST
  be disabled so a double click cannot send it twice.
- **FR-027**: Results MUST be handled as follows: success → the order confirmation page;
  `cartChanged` → stay on the page and list each affected item by name with its status and the
  amount still available, with a link back to the cart; `cartEmpty` → `/cart` with a message;
  `checkoutConflict` → "Please try again"; field errors → shown on the matching fields. Whatever was
  typed MUST be kept on every failure.

**Order confirmation and orders**

- **FR-028**: The confirmation (`/account/orders/[id]?placed=1`) MUST show a thank-you message with
  the order number, total, shipping details and items, and links to keep shopping or see all
  orders.
- **FR-029**: `/account/orders` MUST list the customer's orders newest first, 10 per page, with
  order number, date (Cairo time), status, item count and total, with the page kept in the address,
  and an empty message when there are none.
- **FR-030**: `/account/orders/[id]` MUST show status, created and updated dates (Cairo time),
  shipping details, notes, items with their snapshot names, colors, sizes, unit prices, quantities
  and line totals, subtotal, shipping fee and total. Another customer's order, an unknown id or a
  non-numeric id MUST show the 404 page.
- **FR-031**: The cancel action MUST be shown only when the API says the order can be cancelled,
  and MUST ask for confirmation. Results: success → the page shows Cancelled and the action
  disappears; `orderCannotBeCancelled` → a message and the page shows the current status;
  `orderConflict` → "Please try again".
- **FR-032**: Order statuses MUST be shown with friendly labels (Pending, Confirmed, Shipped,
  Delivered, Cancelled), the same everywhere.
- **FR-033**: `/account` MUST link to the orders. `/account/orders` and its children are protected
  like `/account`.

**Security and BFF (unchanged from 005)**

- **FR-034**: The browser MUST still never contact the API (except product images, as in 005), and
  no token is ever readable by browser scripts. Guest cart resolving, adding, merging, checkout and
  cancel all run in the store's server code.
- **FR-035**: Every input sent from the browser to the store's server in this feature (guest lines,
  quantities, ids, shipping details) MUST be validated on the server before calling the API.
- **FR-036**: All API errors MUST be shown as friendly messages; raw codes and technical details
  are never shown (005 FR-011).

**Quality**

- **FR-037**: Unit and component tests MUST run against a fake API and cover: the guest cart store
  (limits, adding up, malformed data, cross-tab sync, clearing only after a successful merge), the
  guest cart resolver, cart and checkout error handling, the merge summary, and the cancel flow;
  changed code MUST reach at least 80% line and branch coverage.
- **FR-038**: End-to-end tests MUST run against the real local backend. Because they change stock
  and orders, the e2e database (`OnlineStore_E2E`, never the developer's database) MUST be dropped
  and re-created from a fresh seed before every run, and every test that places or cancels orders
  MUST use a newly registered customer, so runs never depend on each other. The 005 e2e tests MUST
  keep passing with this reset, including the network check.
- **FR-039**: No backend code is changed in this feature, and no new dependency is added without
  approval.

### Key Entities

- **Guest cart line**: variant id, product slug and quantity (1–5), kept in the visitor's browser;
  at most 30 per cart, one per variant. Untrusted.
- **Resolved cart line**: what the store's server returns for a guest line or reads from the server
  cart: product name, slug, color, size, current price, image, quantity, `maxQuantity`, line total
  and status (`available`, `quantityReduced`, `outOfStock`, `unavailable`); server lines also have
  their line id.
- **Cart summary**: lines, subtotal of available lines, shipping fee and total (customers only),
  whether it can be checked out, and the unit count shown in the header.
- **Merge result**: the updated server cart and the list of skipped or reduced entries with their
  reason, shown to the customer once after landing.
- **Shipping details**: full name, phone, city, address line, optional notes.
- **Order**: number, status, created and updated dates, shipping details, notes, item snapshots
  (name, color, size, unit price, quantity, line total), subtotal, shipping fee, total, and whether
  it can be cancelled.
- **Order summary**: id, number, status, item count, total and created date, as listed in
  `/account/orders`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 12 acceptance criteria supplied with this feature pass against the 001 seed data
  (mapped in the quality checklist).
- **SC-002**: A visitor can go from a product page to a placed order (add, log in, check out) in
  under 3 minutes.
- **SC-003**: 100% of guest carts survive reloads and show the same count in every open tab.
- **SC-004**: 100% of successful merges leave nothing in browser storage; 100% of failed merges
  leave the guest cart unchanged.
- **SC-005**: 0 duplicate orders from double clicks in the tested journeys.
- **SC-006**: 0 orders are created when a cart line changed before checkout, and the customer can
  see every affected item by name.
- **SC-007**: 0 browser requests go to the API's host (other than image loads, as in 005), and 0
  tokens are readable by browser scripts in the tested journeys.
- **SC-008**: Every end-to-end run starts from the same seed data and gives the same result when
  repeated (0 failures caused by a previous run).
- **SC-009**: Changed frontend code has at least 80% line and branch coverage.

## Assumptions

- The backend from 001–004 is finished and unchanged; the cart, merge and order contracts are those
  in `specs/003-backend-shopping/contracts/api.md`.
- The header count is the number of units (sum of quantities), as AC 1 shows (×2 → 2); the server
  cart's own `itemCount` is the number of lines, so the count is computed from the cart's lines.
- The add-to-cart, quantity and product details come from the 005 product page; this feature only
  wires up the reserved add-to-cart area.
- The guest cart line keeps the product slug so the server can load public product details and so
  the merge summary can name products; the server never trusts the stored values.
- When a guest line's quantity is above what can be bought, the guest cart keeps the stored
  quantity and shows it as reduced (same as the server cart); it is not changed silently.
- The merge summary is shown once on the page the customer lands on, and is not kept after it is
  dismissed or the next page is opened.
- Only the full name is prefilled on the checkout form; the account's phone is not used, because
  the shipping phone may differ.
- The shipping fee and totals for customers always come from the API; visitors see only the
  subtotal and the "shipping is added at checkout" note.
- Order dates are shown in Cairo time using the 005 date helper; money uses the 005 EGP helper.
- AC 7's "changed directly in the e2e database" is done by the e2e test against `OnlineStore_E2E`
  only (local database, constitution Project Workflow); the way it changes the data is chosen in
  planning.
- AC 9's Confirmed order is the demo customer's ORD-0006 from the seed (read-only check); orders
  that are placed or cancelled use newly registered customers.
- Today the 005 e2e setup creates `OnlineStore_E2E` once and reuses it; this feature changes it to
  drop and re-create it before every run (FR-038).
- Issue #11 tracks 005–007, so this PR uses `Refs #11`; only 007 uses `Closes #11`.

## Dependencies

- 003-backend-shopping: cart, merge, checkout and customer orders endpoints and error codes.
- 005-frontend-store: app shell, header with the reserved cart area, product page variant picker,
  BFF API client and session cookies, route protection, `returnUrl` rules, money and date helpers,
  error mapping, test setup and the e2e network check.
- Constitution v1.8.3: III (BFF, browser never calls the API), Frontend (guest cart in
  localStorage, merged on login; `/checkout` protected), Business Rules (cash on delivery, max 5
  per variant, customers cancel Pending only).

## Out of Scope

- Admin pages (007); online payment; saved addresses; editing orders; wishlist; deployment.
- Any backend change, including a "variants by id" endpoint.
