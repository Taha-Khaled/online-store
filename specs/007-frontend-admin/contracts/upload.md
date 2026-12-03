# Contract: Image Upload Route (007-frontend-admin)

`POST /admin/products/{id}/images/upload` — Route Handler
`src/app/admin/products/[id]/images/upload/route.ts` ([research R5](../research.md#r5-image-upload-through-a-route-handler-developer-decision-critical)).
Called only by the store's own upload form with `fetch` (same origin). The proxy runs first:
renewal, and the 005 route rules (visitor → login redirect, customer → 403 rewrite).

## Request

`multipart/form-data`: `file` (required), `colorId` (optional, positive integer), `isMain`
(optional, `"true"` / `"false"`, default false).

## Checks, in order (stop at the first failure)

| # | Check | Response (JSON `AdminActionResult`) |
|---|---|---|
| 1 | `Origin` equals the store's own origin | 403 `{ ok: false, message: "This upload was refused." }` |
| 2 | path id `^[1-9]\d{0,9}$` ≤ 2³¹−1 | 404 `{ ok: false, message: "This product no longer exists." }` |
| 3 | `Content-Length` present (before reading the body) | 411 `{ ok: false, message: "The upload could not be read. Please try again." }` |
| 4 | `Content-Length` ≤ 5 MiB + 64 KiB | 413 `{ ok: false, fieldErrors: { file: "The file is larger than 5 MB." } }` |
| 5 | read the body as a stream, **counting bytes**: stop and refuse as soon as the count passes 5 MiB + 64 KiB; when the stream ends, the count must equal `Content-Length` (a body cut short — e.g. by the proxy's 10 MB buffer — is never forwarded) | over the limit → 413 as #4; count ≠ `Content-Length` → 400 `{ ok: false, message: "The upload could not be read. Please try again." }`; nothing is sent to the API |
| 5b | the counted bytes parse as form data with one `file` part | 400 `{ ok: false, fieldErrors: { file: "Choose an image to upload." } }` |
| 6 | file 1 B – 5 MiB; MIME `image/jpeg`/`png`/`webp`; `colorId`, `isMain` valid | 400 with the field message (`file`: "Use a JPEG, PNG or WebP image of up to 5 MB."; `colorId`: "Choose one of the product's colors.") |
| 7 | API `POST /api/admin/products/{id}/images` | 201 → 200 `{ ok: true }` + revalidate; `invalidImage` → 400 `fieldErrors.file` "This file is not a JPEG, PNG or WebP image."; field error on `colorId` → 400 `fieldErrors.colorId`; `imageConflict` → 409 "Please try again."; `productNotFound` → 404 as #2; 401 → 401 `{ ok: false, message: "Your session has ended.", sessionEnded: true }`; other → 502 generic |

Never logged: the file name, size or bytes. The API's error text is never passed through.

## Browser side (`components/admin/images/image-upload-form.tsx`)

Before sending: one file, extension `.jpg/.jpeg/.png/.webp`, MIME type in the three types, size
≤ 5,242,880 B — else the same `file` message, nothing sent. While sending: the button is disabled.
After `{ ok: true }`: form reset, `router.refresh()`.

The route is under `/admin`, so the proxy's 005 rules run first: an ended session is redirected to
`/login…` (fetch follows it and receives HTML) and a non-admin gets the HTML "not allowed" page.
So the form treats **any response that was redirected (`response.redirected`) or is not
`application/json`**, and `{ sessionEnded: true }`, as "session ended": it navigates to
`/auth/session-ended?returnUrl=/admin/products/{id}` (login, then back to the same page). It never
tries to parse such a response and never shows a parse error. A network failure shows the generic
message.
