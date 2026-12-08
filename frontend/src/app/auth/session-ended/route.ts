import { type NextRequest, NextResponse } from 'next/server'
import { clearSession } from '@/lib/auth/cookies'
import { safeReturnUrl } from '@/lib/auth/return-url'

/**
 * GET /auth/session-ended?returnUrl=<path> (contracts/session.md): a page found the API session
 * invalid while rendering, where cookies cannot be changed. Clear them here, then go to login.
 */
export function GET(request: NextRequest): NextResponse {
  const returnUrl = safeReturnUrl(request.nextUrl.searchParams.get('returnUrl'), '/')
  const login = returnUrl === '/' ? '/login' : `/login?returnUrl=${encodeURIComponent(returnUrl)}`

  // A relative Location: behind a reverse proxy `request.url` holds the internal host, not the site's.
  const response = new NextResponse(null, { status: 307, headers: { Location: login } })
  clearSession(response.cookies)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
