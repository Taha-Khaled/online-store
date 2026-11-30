import type { UserRole } from '@/lib/api/types'
import { landingPage, safeReturnUrl } from './return-url'

// Who may open which page (research R6). Pure, so the whole table is unit-tested; the proxy applies
// it. For user experience only: the API checks every protected call itself (FR-016).

export type RouteDecision =
  | { kind: 'next' }
  | { kind: 'redirect'; to: string }
  /** Show the "not allowed" page (status 403) without changing the URL. */
  | { kind: 'notAllowed' }

const NEXT: RouteDecision = { kind: 'next' }

function isUnder(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`)
}

function toLogin(pathname: string, search: string): RouteDecision {
  return { kind: 'redirect', to: `/login?returnUrl=${encodeURIComponent(pathname + search)}` }
}

/** `search` is the raw query string including `?` (or empty); `role` is null for a visitor. */
export function decideRoute(pathname: string, search: string, role: UserRole | null): RouteDecision {
  if (isUnder(pathname, '/account')) {
    if (role === null) return toLogin(pathname, search)
    return role === 'Admin' ? { kind: 'redirect', to: '/admin' } : NEXT
  }

  if (isUnder(pathname, '/admin')) {
    if (role === null) return toLogin(pathname, search)
    return role === 'Admin' ? NEXT : { kind: 'notAllowed' }
  }

  if ((pathname === '/login' || pathname === '/register') && role !== null) {
    if (role === 'Admin') return { kind: 'redirect', to: '/admin' }
    const returnUrl = new URLSearchParams(search).get('returnUrl')
    return { kind: 'redirect', to: safeReturnUrl(returnUrl, landingPage(role)) }
  }

  return NEXT
}
