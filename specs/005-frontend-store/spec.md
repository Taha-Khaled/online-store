# Feature Specification: Frontend Store — App, BFF Authentication & Public Catalog

**Feature Branch**: `feat/005-frontend-store`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Frontend store for the online clothing & shoes store: the Next.js app,
the backend-for-frontend (BFF) authentication, and the public catalog pages. Frontend only; no
backend changes. Uses the finished backend (001–004)." (The full description, the 14 acceptance
criteria and the out-of-scope list supplied by the developer are reproduced in the requirements
below.)

**Tracking**: GitHub issue #11, shared with 006 and 007. Commit work items use `#F005-T0xx`; the PR
description uses `Refs #11` (not `Closes #11`), because 006 and 007 follow under the same issue.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitor browses and finds products (Priority: P1)

A visitor opens the store, sees the featured products and the main categories, moves through the
category menu, searches, filters and sorts the product list, and pages through the results. Any
list they see can be shared as a link or reloaded and shows the same results.

**Why this priority**: browsing is the store's front door; without it nothing else on the site has
value.

**Independent Test**: with the seeded backend running and no login, open the home page, use the
category menu, search, filters, sorting and paging, and compare the counts with the API.

**Acceptance Scenarios**:

1. **Given** the seeded store, **When** a visitor opens the home page, **Then** the 6 featured
   products are shown with their images and prices in EGP, together with entry points to Men,
   Women and Shoes.
2. **Given** the seeded store, **When** a visitor opens `/products`, **Then** 18 products are
   reported, 12 on the first page and 6 on the second.
3. **Given** the product list, **When** the visitor changes a filter, the sort order or the page,
   **Then** the address changes to include it, and reloading or opening that address shows the
   same results.
4. **Given** the seeded store, **When** the visitor searches `shoes` and filters by size 42,
   **Then** 5 products are shown, the same as the API returns for those values.
5. **Given** the seeded store, **When** the visitor opens the category menu, **Then** it shows Men,
   Women and Shoes with their child categories; **When** they choose Shoes, **Then** 6 products
   are shown.
6. **Given** a category is selected, **When** the visitor opens the filters, **Then** only the
   colors, sizes and price range available in that category are offered.
7. **Given** filter values that match nothing, **When** the list loads, **Then** a clear "no
   products found" message is shown with a way to clear the filters.
8. **Given** a phone-sized screen, **When** the visitor opens the filters, **Then** they appear in
   a drawer that can be closed, and the list stays readable without horizontal scrolling.

---

### User Story 2 - Visitor chooses a product's color, size and quantity (Priority: P1)

A visitor opens a product, sees its images, picks a color (and the images change to that color),
picks a size that is in stock in that color, and picks a quantity no larger than what can be
bought.

**Why this priority**: choosing a variant is the step right before buying; 006 builds the cart on
top of it.

**Independent Test**: open seeded products and check images, disabled sizes and quantity limits
against the seeded stock.

**Acceptance Scenarios**:

1. **Given** `classic-cotton-t-shirt`, **When** the visitor opens it, **Then** 3 colors are
   offered.
2. **Given** that product, **When** the visitor chooses White, **Then** the images change to the
   White images, and size L is shown but cannot be chosen.
3. **Given** that product, **When** the visitor chooses Black and M, **Then** the quantity cannot
   go above 1.
4. **Given** any product, **When** the visitor has not yet chosen a size, **Then** the quantity
   selector cannot be used beyond 1 and the space reserved for "add to cart" is visible.
5. **Given** an unknown or inactive product slug, **When** it is opened, **Then** the "page not
   found" page is shown with a way back to the store.
6. **Given** any product, **When** the page is shared or indexed, **Then** it has its own title
   and description taken from the product.

---

### User Story 3 - Customer registers, logs in and logs out (Priority: P1)

A visitor creates an account and is logged in immediately, or logs in with an existing account;
the header then shows their name. They can log out from the header.

**Why this priority**: accounts are needed for checkout (006) and for the admin area (007).

**Independent Test**: register a new email, log out, log in with the demo customer, try a wrong
password, and register an existing email.

**Acceptance Scenarios**:

1. **Given** a new email, **When** a visitor registers with valid details, **Then** they are logged
   in and the header shows their full name.
2. **Given** an email that already has an account (any letter case), **When** a visitor registers
   with it, **Then** the error is shown on the email field and nothing else is lost from the form.
3. **Given** invalid entries (e.g. a password without a digit, a phone with letters), **When** the
   visitor submits, **Then** each problem is shown on its field before anything is sent, using the
   same rules the API applies.
4. **Given** the demo customer, **When** they log in, **Then** the header shows "Demo Customer".
5. **Given** a wrong password or an email with no account, **When** logging in, **Then** the same
   generic error is shown, which does not say whether the email exists.
6. **Given** a logged-in customer, **When** they log out, **Then** the header shows login and
   register again, the session is ended on the API, and going back in the browser does not show
   the account page.
7. **Given** a logged-in customer, **When** they open `/account`, **Then** their full name and
   email are shown.

---

### User Story 4 - Protected areas send people to the right place (Priority: P2)

Pages that need a login send visitors to the login page and bring them back afterwards; admins land
in the admin area; customers cannot enter it; links that try to send users to another site after
login are ignored.

**Why this priority**: required before checkout (006) and the admin area (007) can be built, but a
visitor can already browse without it.

**Independent Test**: open `/account` and `/admin` as a visitor, a customer and the admin, and log
in with different `returnUrl` values.

**Acceptance Scenarios**:

1. **Given** a visitor who is not logged in, **When** they open `/account`, **Then** they are sent
   to `/login?returnUrl=/account`, and after logging in as a customer they land on `/account`.
2. **Given** the admin, **When** they log in, **Then** they land on `/admin` (a placeholder page).
3. **Given** a logged-in customer, **When** they open `/admin`, **Then** a "not allowed" page is
   shown with a way back to the store.
4. **Given** a logged-in admin, **When** they open `/login` or `/account`, **Then** they are sent
   to `/admin`.
5. **Given** a login link whose `returnUrl` is `https://evil.com` or `//evil.com`, **When** the
   visitor logs in, **Then** they land on the home page.
6. **Given** a visitor who is not logged in, **When** they open `/admin`, **Then** they are sent to
   `/login?returnUrl=/admin`.

---

### User Story 5 - Session stays alive safely (Priority: P2)

A logged-in user keeps working after the short-lived access token expires, without being asked to
log in again, and without any token ever being readable by the page's scripts. Several requests at
the same moment never cause the backend to see a token reused.

**Why this priority**: without silent renewal every user is logged out every 15 minutes; without
the single-renewal rule the backend's reuse detection would log users out everywhere.

**Independent Test**: log in, let the access token expire (or simulate it), load a page that makes
several API calls, and count the renewal calls; inspect what browser scripts can read.

**Acceptance Scenarios**:

1. **Given** a logged-in user whose access token has expired, **When** they load the next page,
   **Then** the session is renewed silently and they stay logged in.
2. **Given** an expired access token, **When** several server requests need the session at the same
   moment, **Then** exactly one renewal call is made and all requests use its result.
3. **Given** a refresh token the API rejects, **When** renewal is attempted, **Then** the session
   cookies are cleared and the user is treated as a visitor (protected pages send them to login).
4. **Given** a logged-in user, **When** browser scripts read the page's cookies and storage,
   **Then** no access or refresh token is found.
5. **Given** the end-to-end journeys, **When** the browser's network traffic is recorded, **Then**
   no request goes to the API's host except to load product images.

---

### Edge Cases

- A product list address with invalid values (unknown sort, page 0, letters as a price, min price
  above max price): the list falls back to the default for that value instead of showing an error.
- A page number beyond the last page: the empty-results message is shown with a way back to
  page 1.
- An unknown category slug in the address: the "page not found" page is shown.
- A product with no main image, or a color with no images: a neutral placeholder image is shown.
- A product whose every size is out of stock in the chosen color: all sizes are disabled and an
  "out of stock" message is shown.
- Changing the color after a size was chosen: if that size is out of stock in the new color, the
  size selection is cleared; the quantity is reduced to the new maximum.
- The API is unreachable or returns an unexpected error: the error page is shown with a way back,
  and no internal details or raw codes are shown to the user.
- Renewal while the user has two tabs open: both tabs keep working; the API never sees the same
  refresh token twice from this site.
- Logout when the API's logout call fails or the refresh token is already invalid: the cookies are
  still cleared and the user is logged out on this device.
- A `returnUrl` that is empty, points to `/login` itself, or uses backslashes or an encoded
  `//`: treated as unsafe or pointless and replaced by the default landing page.
- A customer who opens `/login` or `/register` while already logged in: sent to the home page
  (or to a safe `returnUrl`).
- The refresh token itself has expired (after 7 days): the user is treated as a visitor.

## Requirements *(mandatory)*

### Functional Requirements

**Application and configuration**

- **FR-001**: The store MUST be a single web application under `/frontend`, English only,
  left-to-right, with all prices in EGP, and MUST be usable on phone, tablet and desktop widths
  (designed phone-first).
- **FR-002**: The address of the backend API MUST be server-side configuration only and MUST NOT be
  sent to the browser. The host that serves product images MUST come from configuration and be the
  only external image source allowed.
- **FR-003**: Pages and their data loading MUST be rendered on the server; only interactive parts
  (pickers, menus, drawers, forms) run in the browser (constitution, Frontend).

**Backend-for-frontend (constitution III)**

- **FR-004**: The browser MUST NOT call the API directly, except to load product images. Every API
  call MUST be made from the store's server code through one shared server-side API client.
- **FR-005**: After login or registration, the access token and refresh token MUST be stored only
  in cookies on the store's own domain that browser scripts cannot read (httpOnly), sent only over
  HTTPS in production (Secure), and with SameSite Lax. No token is ever placed in browser storage,
  page markup or data sent to the browser.
- **FR-006**: The API client MUST send the access token as a Bearer header on calls that need a
  session.
- **FR-007**: When the access token has expired or is about to expire (based on the expiry times
  the API returns), the API client MUST renew it with the refresh token, store the new pair in the
  cookies, and continue the original request.
- **FR-008**: There MUST be at most one renewal call per refresh token, even when several requests
  need renewal at the same moment (parallel data loading on one page, prefetches, two tabs). Later
  requests MUST wait for that renewal and reuse its result.
- **FR-009**: If renewal fails, the session cookies MUST be cleared and the visitor treated as
  logged out.
- **FR-010**: Logout MUST call the API's logout with the refresh token and MUST always clear the
  session cookies, even if the API call fails.
- **FR-011**: API error responses (`code`, `message`, field `errors`, `details`) MUST be turned
  into friendly messages; field errors MUST be shown on the matching form fields. Raw codes and
  technical details are never shown to the user.

**Route protection**

- **FR-012**: `/account` MUST require a logged-in customer and `/admin` a logged-in admin. The same
  rule will be reused for checkout in 006.
- **FR-013**: A visitor who is not logged in and opens a protected page MUST be sent to
  `/login?returnUrl=<that path>` and, after logging in, to that path.
- **FR-014**: `returnUrl` MUST be followed only when it is a relative path on this site (starts with
  a single `/`, not `//` or `/\`, and has no scheme or host). Anything else MUST be ignored and the
  user sent to the default landing page (home for customers, `/admin` for admins).
- **FR-015**: A customer opening `/admin` MUST see a "not allowed" page. An admin opening `/login`
  or `/account` MUST be sent to `/admin`. A logged-in customer opening `/login` or `/register` is
  sent to the home page (or a safe `returnUrl`).
- **FR-016**: Route checks are for user experience only; the API remains the authority for every
  protected action.

**Layout and pages**

- **FR-017**: Every page MUST share a header with the logo, a category menu built from the API's
  category tree, a search box, an account menu (login and register, or the user's name with
  logout), and a reserved cart area that 006 fills in; and a footer.
- **FR-018**: The home page MUST show the featured products and entry points to the main
  categories.
- **FR-019**: `/products` MUST offer search, category, colors, sizes, price range and featured
  filters, sorting (newest, price low to high, price high to low, name) and pagination (12 per
  page), all kept in the page address so a link or reload shows the same results.
- **FR-020**: The filter options MUST come from the API's filter information for the current
  category. On phone widths, filters MUST open in a drawer. Empty results MUST show a clear
  message.
- **FR-021**: Each product card MUST show the main image, name, price in EGP and available colors,
  and link to the product page.
- **FR-022**: The product page MUST show images that switch with the selected color, a color
  picker, a size picker where sizes out of stock in the selected color are disabled, and a quantity
  selector limited to that variant's `maxQuantity`. It MUST reserve the place of the add-to-cart
  action, which 006 wires up.
- **FR-023**: Unknown or inactive products MUST show the 404 page. Each product page MUST have its
  own title and description for search engines.
- **FR-024**: Login and registration forms MUST be validated in the browser with the same rules as
  the API (registration: full name 2–100 characters; valid email up to 256; phone up to 20, digits
  only with an optional leading `+`; password 8–128 with at least one letter and one digit; login:
  both fields required, password at most 128), and MUST also show the API's own errors (e.g. email
  already exists on the email field).
- **FR-025**: Login errors MUST never reveal whether the email exists.
- **FR-026**: Successful registration MUST log the new customer in.
- **FR-027**: `/account` MUST show the customer's full name and email (orders come in 006).
- **FR-028**: `/admin` MUST be a placeholder page for admins (built out in 007).
- **FR-029**: The store MUST have a "page not found" page and an error page, each with a way back
  to the store.

**Shared helpers**

- **FR-030**: Money MUST be formatted as EGP in one consistent format across the site.
- **FR-031**: Dates from the API are UTC and MUST be shown in Cairo time (constitution V).
- **FR-032**: Product images MUST use optimized image loading with sizes suited to each layout,
  and alt text made of the product name and color name.

**Quality**

- **FR-033**: Unit and component tests MUST run without the backend, against a fake API, and reach
  at least 80% line and branch coverage on changed code (constitution, Frontend coverage).
- **FR-034**: A few end-to-end tests MUST run against the real local backend with seed data and
  cover the main journeys (browse, filter, product choice, register, login, protected routes,
  logout), including a check that the browser sends no request to the API's host except for
  images.
- **FR-035**: The single-renewal rule (FR-008) MUST be tested directly: several parallel requests
  with an expired access token produce exactly one renewal call.
- **FR-036**: No backend code is changed in this feature. Only approved frontend dependencies are
  used (constitution, Approved dependencies); exact versions are pinned.

### Key Entities

- **Session**: the logged-in state on this site: access token and its expiry, refresh token and its
  expiry, and the user's id, full name, email and role (Customer or Admin). Held only in httpOnly
  cookies; the user's name and role may be shown on pages, the tokens never.
- **Category tree**: top-level categories (Men, Women, Shoes) and their children, each with a name
  and slug; used for navigation and filtering.
- **Product summary**: name, slug, price, category name, featured flag, main image and colors; shown
  in lists and on the home page.
- **Product details**: description, category, colors with their images, sizes, and variants (color
  + size) with in-stock flag and `maxQuantity`.
- **Product list query**: search, category, colors, sizes, price range, featured, sort and page,
  as kept in the page address.
- **Filter options**: colors, sizes and price range available for a category.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 14 acceptance criteria supplied with this feature pass against the 001 seed data
  (mapped in the quality checklist).
- **SC-002**: A visitor can go from the home page to a chosen product with color, size and quantity
  selected in under 1 minute.
- **SC-003**: 100% of product list addresses reloaded or opened in a new browser show the same
  results and page as before.
- **SC-004**: Product counts shown for any search, filter and sort combination match the API's
  counts 100% of the time.
- **SC-005**: 0 tokens are readable by browser scripts or present in browser storage at any point
  in the tested journeys.
- **SC-006**: 0 browser requests go to the API's host other than image loads in the end-to-end
  tests.
- **SC-007**: When any number of parallel requests meet an expired session, exactly 1 renewal call
  is made, and the user is never logged out by the backend's reuse detection because of this site.
- **SC-008**: A logged-in user stays logged in across access-token expiry for the full 7-day life
  of their refresh token without re-entering their password.
- **SC-009**: 0 logins redirect to another site, whatever `returnUrl` is supplied.
- **SC-010**: Changed frontend code has at least 80% line and branch coverage.

## Assumptions

- The backend from 001–004 is finished and unchanged; its contract is the one in
  `specs/002-backend-core/contracts/api.md` (access token 15 minutes, refresh token 7 days, rotation
  with reuse detection, `maxQuantity = min(stock, 5)`).
- "About to expire" means within a short safety margin (around 30 seconds) of the access token's
  expiry time, chosen in planning.
- The single-renewal rule is guaranteed within one running instance of the store's server; the
  store is hosted as a single Node.js site (constitution, Deployment). If several instances were
  ever run, this rule would need revisiting.
- In local development the store runs over plain HTTP, so the Secure flag is applied in production
  only (constitution III requires Secure cookies once HTTPS is enabled before release).
- Seeded accounts are `admin@store.local` (Store Admin) and `customer@store.local` (Demo Customer);
  their passwords come from the developer's secrets, not from this spec.
- The session's user details are taken from the login, registration or renewal response; the API's
  current-user endpoint is used where the stored details are missing or need checking.
- Invalid values in a product list address are dropped and replaced by defaults rather than
  showing an error page, except an unknown category, which shows 404.
- The guest cart in browser storage (constitution, Frontend) and its merge on login belong to 006;
  this feature only reserves the cart area in the header.
- Issue #11 tracks 005–007, so this PR uses `Refs #11` and only the last of the three uses
  `Closes #11` (constitution 1.8.1, Work items).
- Out of scope: cart, checkout and customer orders (006); admin pages beyond the protected
  placeholder (007); other languages; deployment.
