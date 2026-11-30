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

  const response = NextResponse.redirect(new URL(login, request.url))
  clearSession(response.cookies)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
