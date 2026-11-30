import { type NextRequest, NextResponse } from 'next/server'
import type { UserRole } from '@/lib/api/types'
import { readUser, SESSION_COOKIES } from '@/lib/auth/cookies'
import { decideRoute } from '@/lib/auth/route-rules'

// Runs before every page and Server Action (Next.js 16 `proxy`, Node.js runtime; research R2, R6).
// Route checks are for user experience only; the API authorizes every protected call (FR-016).

/** The role of the session in the cookies, or null for a visitor (same rule as `getSession`). */
function sessionRole(request: NextRequest): UserRole | null {
  if (!request.cookies.get(SESSION_COOKIES.refreshToken)?.value) return null
  return readUser(request.cookies)?.role ?? null
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl
  const decision = decideRoute(pathname, search, sessionRole(request))

  switch (decision.kind) {
    case 'redirect':
      return NextResponse.redirect(new URL(decision.to, request.url))
    case 'notAllowed':
      // Keep the URL (/admin) and explain why, with a 403 status.
      return NextResponse.rewrite(new URL('/not-allowed', request.url), { status: 403 })
    default:
      return NextResponse.next()
  }
}

export const config = {
  // Everything except build assets, optimized images and files from `public/` (research R6).
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt)$).*)'],
}
