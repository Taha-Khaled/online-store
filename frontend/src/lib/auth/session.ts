import 'server-only'
import { cookies } from 'next/headers'
import type { AuthUser } from '@/lib/api/types'
import { readUser, SESSION_COOKIES } from './cookies'

export interface Session {
  user: AuthUser
}

/**
 * The logged-in user for this request, from the httpOnly cookies (research R6), or null.
 * Unverified: for display and routing only; the API checks every token it receives.
 */
export async function getSession(): Promise<Session | null> {
  const store = await cookies()
  if (!store.get(SESSION_COOKIES.refreshToken)?.value) return null
  const user = readUser(store)
  return user ? { user } : null
}
