# Contract: BFF Session (005-frontend-store)

How the store's server holds and renews the API session. The API side is the 002 contract
([api.md](../../002-backend-core/contracts/api.md), Auth).

## Configuration (server-only; no `NEXT_PUBLIC_` variables)

| Variable | Example (local) | Used by |
|---|---|---|
| `API_BASE_URL` | `http://localhost:5103` | API client, renewal |
| `IMAGES_BASE_URL` | `http://localhost:5103` | image URLs, `next.config.ts` `remotePatterns` |

Missing or non-absolute values stop the server at startup with a message naming the variable.

## Cookies

| Name | Value | Max-age | Attributes |
|---|---|---|---|
| `store_at` | access token | seconds until `accessTokenExpiresAt` | httpOnly, SameSite=Lax, Path=/, Secure in production |
| `store_rt` | refresh token | seconds until `refreshTokenExpiresAt` | same |
| `store_user` | base64url JSON `{ id, fullName, email, role }` | same as `store_rt` | same |

- Written only by: the proxy (renewal), `loginAction`, `registerAction`. Deleted by: the proxy
  (rejected renewal), `logoutAction`, and the `/auth/session-ended` Route Handler.
- Never written to `localStorage`/`sessionStorage`, page HTML, RSC payload or props of Client
  Components. Client Components receive at most `{ fullName, role }`.

## Proxy (`src/proxy.ts`) per request

1. Skip: `_next/static`, `_next/image`, `favicon.ico`, files in `public/` (matcher).
2. If `store_rt` exists and (`store_at` is missing or its `exp` ≤ now + 30 s): `renewSession(rt)`.
   - `renewed` → set the three cookies on the request (for this render) and on the response.
   - `rejected` → delete the three cookies on the request and the response; continue as visitor.
   - `failed` → leave cookies; continue as visitor for this request.
3. `decideRoute(pathname, user)` ([research R6](../research.md#r6-reading-the-session-and-route-rules)):
   `next` | redirect to `/login?returnUrl=<path+query>` | redirect to a path | rewrite to
   `/not-allowed` (403).
4. Cookies changed in step 2 are also applied to redirect/rewrite responses.

## `renewSession(refreshToken)` (`lib/auth/renewal.ts`)

- At most one `POST /api/auth/refresh` per refresh token at a time; concurrent callers share the
  promise; the settled `renewed`/`rejected` result is reused for 30 s. Key = SHA-256 of the token.
- Returns `renewed { auth }` (200), `rejected` (401 or 400), `failed` (network, 5xx, other).

## Server Actions

| Action | Input | API call | Success | Failure |
|---|---|---|---|---|
| `loginAction` | `{ email, password, returnUrl? }` | `POST /api/auth/login` | set cookies; redirect to `safeReturnUrl(returnUrl, role default)` | `invalidCredentials` → generic `formError`; `validationFailed` → `fieldErrors`; other → friendly `formError` |
| `registerAction` | `{ fullName, email, phone, password, returnUrl? }` | `POST /api/auth/register` | same as login (role Customer) | `emailAlreadyExists` → `fieldErrors.email`; `validationFailed` → `fieldErrors` |
| `logoutAction` | — | `POST /api/auth/logout { refreshToken }` (errors ignored) | always delete cookies; redirect `/` | — |

Every action re-validates its input with the same zod schema on the server before calling the API.

## Route Handler `GET /auth/session-ended?returnUrl=<path>`

Used by protected pages when the API answers 401 during rendering (Server Components cannot delete
cookies). Deletes the three cookies, then redirects to `/login?returnUrl=<safeReturnUrl(returnUrl, '/')>`.
Without it, `/login` would see the old cookies and the proxy would send the user back to the page,
which would get 401 again (a redirect loop). No API call.

## Errors (`ApiError`)

`{ status, code, message, fieldErrors: Record<string, string>, details }` — first message per field.
Client-facing text comes only from `lib/api/error-messages.ts`; `message` from the API is used for
field errors (already user-facing), never for 5xx.
