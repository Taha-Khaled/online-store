import 'server-only'
import type { AuthResponse, AuthUser } from '@/lib/api/types'
import { SESSION_COOKIES } from './cookie-names'

// Session cookies (specs/005-frontend-store/contracts/session.md "Cookies"; research R4).
// The functions take any cookie store with get/set/delete: the `cookies()` store in Server
// Actions and Route Handlers, `NextRequest.cookies` and `NextResponse.cookies` in the proxy.

export { SESSION_COOKIES }

export interface SessionCookie {
  name: string
  value: string
  httpOnly: true
  sameSite: 'lax'
  secure: boolean
  path: '/'
  maxAge: number
}

export interface CookieReader {
  get(name: string): { value: string } | undefined
}

export interface CookieWriter {
  set(cookie: SessionCookie): unknown
  delete(name: string): unknown
}

const ROLES: ReadonlySet<string> = new Set(['Customer', 'Admin'])

/** Seconds from `now` until an ISO date, never negative. */
function secondsUntil(isoDate: string, now: number): number {
  return Math.max(0, Math.floor((Date.parse(isoDate) - now) / 1000))
}

function sessionCookie(name: string, value: string, maxAge: number): SessionCookie {
  return {
    name,
    value,
    httpOnly: true,
    sameSite: 'lax',
    // Constitution III (1.8.3): Secure over HTTPS (production); plain-HTTP local development exempt.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  }
}

function encodeUser({ id, fullName, email, role }: AuthUser): string {
  return Buffer.from(JSON.stringify({ id, fullName, email, role })).toString('base64url')
}

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== 'object' || value === null) return false
  const user = value as Record<string, unknown>
  return (
    typeof user.id === 'number' &&
    typeof user.fullName === 'string' &&
    typeof user.email === 'string' &&
    typeof user.role === 'string' &&
    ROLES.has(user.role)
  )
}

/** Stores a login, registration or renewal result in the three session cookies. */
export function writeSession(target: CookieWriter, auth: AuthResponse, now: number = Date.now()): void {
  const refreshMaxAge = secondsUntil(auth.refreshTokenExpiresAt, now)
  target.set(sessionCookie(SESSION_COOKIES.accessToken, auth.accessToken, secondsUntil(auth.accessTokenExpiresAt, now)))
  target.set(sessionCookie(SESSION_COOKIES.refreshToken, auth.refreshToken, refreshMaxAge))
  target.set(sessionCookie(SESSION_COOKIES.user, encodeUser(auth.user), refreshMaxAge))
}

export function clearSession(target: CookieWriter): void {
  target.delete(SESSION_COOKIES.accessToken)
  target.delete(SESSION_COOKIES.refreshToken)
  target.delete(SESSION_COOKIES.user)
}

/** The user stored in `store_user` (unverified: display and routing only), or null. */
export function readUser(source: CookieReader): AuthUser | null {
  const raw = source.get(SESSION_COOKIES.user)?.value
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'))
    return isAuthUser(parsed) ? parsed : null
  } catch {
    return null
  }
}
