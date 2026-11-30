import { type NextRequest, NextResponse } from 'next/server'
import type { UserRole } from '@/lib/api/types'
import { clearSession, type CookieWriter, readUser, SESSION_COOKIES, writeSession } from '@/lib/auth/cookies'
import { readExpiry } from '@/lib/auth/jwt'
import { renewSession } from '@/lib/auth/renewal'
import { decideRoute, type RouteDecision } from '@/lib/auth/route-rules'

// Runs before every page and Server Action (Next.js 16 `proxy`, Node.js runtime; research R1, R2, R6).
//
// 1. Renewal (contracts/session.md "Proxy per request"): Server Components cannot write cookies, so
//    an expired access token is renewed here, before rendering. The new pair is written to the
//    request (this render uses it) and to the response (the browser keeps it). `renewSession`
//    guarantees one API refresh per refresh token however many requests arrive at once.
// 2. Route rules: the decision uses the session as it is after renewal.
//
// Route checks are for user experience only; the API authorizes every protected call (FR-016).

/** Renew when the access token is missing or expires within this many seconds (confirmed default). */
export const RENEW_MARGIN_SECONDS = 30

/** What to do to the response's cookies after renewal (the request has already been updated). */
type ResponseCookies = (target: CookieWriter) => void

/** The refresh token to renew with, or null when the access token is still good (or no session). */
function refreshTokenToRenew(request: NextRequest): string | null {
  const refreshToken = request.cookies.get(SESSION_COOKIES.refreshToken)?.value
  if (!refreshToken) return null
  const expiresAt = readExpiry(request.cookies.get(SESSION_COOKIES.accessToken)?.value)
  const stillValid = expiresAt !== null && expiresAt - Date.now() / 1000 > RENEW_MARGIN_SECONDS
  return stillValid ? null : refreshToken
}

async function renewIfNeeded(request: NextRequest): Promise<ResponseCookies | null> {
  const refreshToken = refreshTokenToRenew(request)
  if (!refreshToken) return null

  const result = await renewSession(refreshToken)
  if (result.kind === 'renewed') {
    const now = Date.now()
    writeSession(request.cookies, result.auth, now)
    return (target) => writeSession(target, result.auth, now)
  }
  // `rejected`: the session is over everywhere. `failed` (API unreachable): render this request as a
  // visitor but keep the browser's cookies, so a later request can renew.
  clearSession(request.cookies)
  return result.kind === 'rejected' ? clearSession : null
}

/** The role of the session in the (possibly renewed) cookies, or null for a visitor. */
function sessionRole(request: NextRequest): UserRole | null {
  if (!request.cookies.get(SESSION_COOKIES.refreshToken)?.value) return null
  return readUser(request.cookies)?.role ?? null
}

function respond(decision: RouteDecision, request: NextRequest, cookiesChanged: boolean): NextResponse {
  // Forward the updated Cookie header so Server Components see the renewed (or cleared) session.
  const forward = cookiesChanged ? { request: { headers: request.headers } } : undefined
  switch (decision.kind) {
    case 'redirect':
      return NextResponse.redirect(new URL(decision.to, request.url))
    case 'notAllowed':
      // Keep the URL (/admin) and explain why, with a 403 status.
      return NextResponse.rewrite(new URL('/not-allowed', request.url), { ...forward, status: 403 })
    default:
      return NextResponse.next(forward)
  }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const cookieHeaderBefore = request.headers.get('cookie')
  const responseCookies = await renewIfNeeded(request)
  const cookiesChanged = request.headers.get('cookie') !== cookieHeaderBefore

  const { pathname, search } = request.nextUrl
  const response = respond(decideRoute(pathname, search, sessionRole(request)), request, cookiesChanged)
  responseCookies?.(response.cookies)
  return response
}

export const config = {
  // Everything except build assets, optimized images and files from `public/` (research R6).
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt)$).*)'],
}
