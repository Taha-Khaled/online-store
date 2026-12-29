# Feature Specification: Light/Dark Theme and Arabic/English

**Feature Branch**: `feat/008-theme-and-languages`

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Feature 008 theme-and-languages (frontend only, GitHub issue #17). Add (1) a light/dark theme toggle for the whole site, remembered in a cookie, with no flash of the wrong theme on load, defaulting to the visitor's system preference; and (2) English and Arabic for both the storefront and the admin dashboard: a language switch in the header, the choice remembered in a cookie (no /ar URL prefix), defaulting from the browser's Accept-Language, Arabic shown right-to-left, numbers, prices (EGP) and dates formatted for the chosen language, and every user-facing text (including error messages mapped from API error codes) translated. Product data from the API (names, descriptions, category names) stays as entered. No backend changes; no new npm dependencies."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Shop in Arabic (Priority: P1)

An Arabic-speaking shopper opens the store, switches the language to Arabic from the header,
and browses, searches, filters, adds to the cart, logs in and checks out with every label,
button, message and price in Arabic, laid out right to left. The choice stays on every page and
on later visits.

**Why this priority**: Most of the store's shoppers read Arabic first; an English-only store
loses them. This is the largest share of the feature's value.

**Independent Test**: Switch to Arabic on the home page, then walk the full purchase path
(catalog → product → cart → login → checkout → order details) and confirm no English interface
text remains, the layout is mirrored, and prices and dates read in Arabic.

**Acceptance Scenarios**:

1. **Given** a visitor viewing the store in English, **When** they choose العربية in the
   header's language switch, **Then** the current page reloads in Arabic, right to left, and
   stays on the same page.
2. **Given** a visitor who chose Arabic, **When** they open any other page or come back days
   later on the same browser, **Then** the store is still in Arabic.
3. **Given** a first-time visitor whose browser prefers Arabic, **When** they open the store,
   **Then** it opens in Arabic without them choosing anything.
4. **Given** a first-time visitor whose browser prefers any other language, **When** they open
   the store, **Then** it opens in English.
5. **Given** the store in Arabic, **When** a product, price, order number or date is shown,
   **Then** product names and descriptions appear as entered by the admin, prices read as
   Egyptian pounds in Arabic, and dates use Arabic month names.
6. **Given** the store in Arabic, **When** an action fails (out of stock, wrong password,
   session ended, server unreachable), **Then** the message is shown in Arabic.

---

### User Story 2 - Manage the store in Arabic (Priority: P2)

The store owner switches the admin dashboard to Arabic and manages products, images,
categories and orders, and reads the dashboard figures, with the whole interface in Arabic and
right to left.

**Why this priority**: The owner uses the dashboard daily; it matters, but the storefront
reaches far more people.

**Independent Test**: Log in as the admin, switch to Arabic, and create a product, add an image,
rename a category and change an order's status, confirming every label, validation message,
confirmation and status is in Arabic.

**Acceptance Scenarios**:

1. **Given** the admin is logged in, **When** they choose Arabic, **Then** every admin page,
   form, table, dialog, validation message and order status is in Arabic, right to left.
2. **Given** the admin dashboard in Arabic, **When** figures (revenue, counts, stock) are
   shown, **Then** they are formatted for Arabic.

---

### User Story 3 - Light or dark theme (Priority: P3)

A visitor or the admin switches between a light and a dark look from the header. The choice
stays across pages and visits; before any choice, the site follows the device's setting.

**Why this priority**: A comfort feature that is valued but does not block buying or managing.

**Independent Test**: With a device set to dark mode, open the site (it is dark), switch to
light, reload and open other pages (they stay light), with no brief flash of the other theme.

**Acceptance Scenarios**:

1. **Given** a first-time visitor whose device prefers dark, **When** they open the site,
   **Then** it shows the dark theme from the first paint.
2. **Given** any visitor, **When** they press the theme toggle, **Then** the site switches theme
   at once and the toggle shows the current state.
3. **Given** a visitor who chose a theme, **When** they load or reload any page, **Then** that
   theme shows from the first paint, with no flash of the other one.
4. **Given** either theme and either language, **When** any page is shown, **Then** all text,
   controls and focus outlines stay readable.

---

### Edge Cases

- The language or theme cookie holds an unknown value: it is ignored and the default rule
  (browser language, device theme) applies.
- The browser sends no language preference: the store opens in English.
- Text mixing directions (an English product name, an order number or a phone number inside an
  Arabic sentence) keeps its own order and does not scramble the sentence.
- A message that counts something (items in the cart, products found) uses the correct Arabic
  plural form for the number (zero, one, two, a few, many).
- An API error code with no translation shows the generic "something went wrong" message in the
  chosen language, never raw system text.
- Switching language while filling a form (login, checkout, product form) reloads the page; any
  unsaved input may be lost, and the visitor is told nothing failed.
- Cookies are blocked: both switches still apply to the current page; the choice is just not
  remembered.

## Requirements *(mandatory)*

### Functional Requirements

**Language**

- **FR-001**: The store MUST offer two interface languages, English and Arabic, on every page of
  the storefront, the account pages, the login and register pages, the error and not-found
  pages, and the admin dashboard.
- **FR-002**: Every page MUST show a language switch in its header that lists each language in
  its own name (English, العربية).
- **FR-003**: Choosing a language MUST apply it to the current page at once, without changing the
  page's address, and MUST keep it for later pages and visits on the same browser for one year.
- **FR-004**: Without a remembered choice, the store MUST pick Arabic when the browser's preferred
  languages rank Arabic above English, and English otherwise.
- **FR-005**: Page addresses MUST stay the same in both languages (no language part in the URL),
  so existing links and bookmarks keep working.
- **FR-006**: In Arabic, every page MUST be laid out right to left (text alignment, reading order,
  icons that point a direction, drawers and menus that open from a side), and in English left to
  right.
- **FR-007**: All interface text MUST come from the chosen language: labels, buttons, headings,
  placeholders, empty states, confirmations, validation messages, order statuses, page titles and
  descriptions shown in the browser tab, and accessibility labels read by screen readers.
- **FR-008**: Error messages shown for API failures MUST be chosen by the error's code and shown
  in the chosen language; system text from the server MUST never be shown.
- **FR-009**: Prices MUST be shown in Egyptian pounds formatted for the chosen language; counts and
  other numbers MUST be formatted for the chosen language; dates MUST be shown in the store's
  time zone with month names in the chosen language.
- **FR-010**: Messages that include a count MUST use the correct plural form of the chosen language.
- **FR-011**: Data entered by the admin (product names and descriptions, category names, color and
  size names, customer names and addresses) MUST be shown exactly as entered in both languages.
- **FR-012**: Text written in the other direction inside a sentence (names, order numbers, SKUs,
  phone numbers, emails) MUST keep its own reading order.

**Theme**

- **FR-013**: Every page MUST offer a theme toggle in its header that switches between light and
  dark and shows which one is active.
- **FR-014**: The chosen theme MUST apply at once and be kept for later pages and visits on the
  same browser for one year.
- **FR-015**: Without a remembered choice, the site MUST follow the device's light or dark setting.
- **FR-016**: The correct theme MUST be in place on the first paint of every page load, with no
  visible flash of the other theme.
- **FR-017**: In both themes, text and controls MUST meet normal readability contrast, including
  status badges, form errors, disabled states and focus outlines.

**Scope**

- **FR-018**: The feature MUST NOT change the backend, its API, or any behavior of the store
  other than language, layout direction, formatting and colors.

### Key Entities

- **Language choice**: the visitor's chosen interface language (English or Arabic), kept on the
  browser for a year; absent until the visitor chooses.
- **Theme choice**: the visitor's chosen theme (light or dark), kept on the browser for a year;
  absent until the visitor chooses.
- **Interface text catalog**: every piece of interface text in both languages, including plural
  forms and the message for each API error code.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In Arabic, a full purchase path (browse → product → cart → login → checkout → order
  details) and a full admin path (dashboard → product edit → image upload → category rename → order
  status change) show zero English interface words, excluding data entered by the admin.
- **SC-002**: Every interface text has both an English and an Arabic version: a check over the
  text catalog finds zero missing entries in either language.
- **SC-003**: Switching language or theme takes one click and the change is visible within
  1 second on a normal connection.
- **SC-004**: Across 20 consecutive page loads with a remembered theme, the other theme is never
  visible, even briefly.
- **SC-005**: Every page passes a readability contrast check in both themes and both languages.
- **SC-006**: All existing store and admin behavior keeps working in both languages: every
  existing automated test still passes.

## Assumptions

- The Arabic wording is Egyptian Arabic in everyday style without diacritics, since the store
  sells in Egypt.
- Prices stay in Egyptian pounds; there is no currency switch.
- Numbers and prices use Latin digits in both languages (as Egyptian shops usually write prices);
  dates keep the store's existing time zone (Africa/Cairo).
- Product, category, color and size data stays single-language (as entered); translating catalog
  data is out of scope.
- Emails and any other text sent by the backend are out of scope (no backend changes).
- A language or theme switch may reload the page; keeping unsaved form input across a switch is
  not required.
- The theme covers two looks only (light and dark); there is no "follow device" option in the
  toggle once a choice is made.
- Excluded from this feature: phone login, Meta Pixel tracking, discount prices, product sliders,
  governorates and guest checkout (guest checkout is features 009 and 010).
- The project constitution currently states "English only, LTR"; this feature amends that line to
  English and Arabic (RTL) for the storefront and admin.
