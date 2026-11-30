import 'server-only'
import { createHash } from 'node:crypto'
import { refresh } from '@/lib/api/auth'
import { isApiError } from '@/lib/api/errors'
import type { AuthResponse } from '@/lib/api/types'

// At most one refresh per refresh token (FR-008; research R3; data-model.md "Renewal cache").
//
// The API rotates the refresh token on every refresh and treats a second use of a rotated token as
// theft, revoking ALL of the user's sessions (002 FR-023). Pages load data in parallel, the browser
// prefetches, and users open several tabs, so many requests can carry the same expired session at
// once. This module makes them share one refresh:
//
// - `inFlight`: refresh-token key → the pending refresh. The first caller starts it; every caller
//   that arrives while it runs gets the same promise. The lookup and the insert happen in one
//   synchronous step (no `await` in between), so two callers can never both start a refresh.
// - `recent`: refresh-token key → the settled result, kept for 30 s. A request that was already on
//   its way with the old cookie (second tab, prefetch) gets the new pair instead of presenting the
//   rotated token again. Rejections are cached too, so they are not retried.
// - Network errors and 5xx (`failed`) are NOT cached: the API may be restarting, and the token was
//   not rotated, so a later request may try again.
//
// Keys are SHA-256 hashes; the raw refresh token is never a map key and is never logged.
// The guarantee holds within one server process (the store runs as a single Node.js site).

export type RenewalResult =
  | { kind: 'renewed'; auth: AuthResponse }
  /** The API refused the refresh token (expired, revoked or rotated): the session is over. */
  | { kind: 'rejected' }
  /** The API could not be reached or failed: keep the session, try again on a later request. */
  | { kind: 'failed' }

export const RESULT_TTL_MS = 30_000

const inFlight = new Map<string, Promise<RenewalResult>>()
const recent = new Map<string, { result: RenewalResult; expiresAt: number }>()

function keyOf(refreshToken: string): string {
  return createHash('sha256').update(refreshToken).digest('hex')
}

/** Drops cached results older than 30 s, so the map only holds recent sessions. */
function sweep(now: number): void {
  for (const [key, entry] of recent) {
    if (entry.expiresAt <= now) recent.delete(key)
  }
}

async function callRefresh(refreshToken: string): Promise<RenewalResult> {
  try {
    return { kind: 'renewed', auth: await refresh(refreshToken) }
  } catch (error) {
    if (isApiError(error) && (error.status === 400 || error.status === 401)) return { kind: 'rejected' }
    return { kind: 'failed' }
  }
}

function settle(key: string, result: RenewalResult): RenewalResult {
  inFlight.delete(key)
  if (result.kind !== 'failed') recent.set(key, { result, expiresAt: Date.now() + RESULT_TTL_MS })
  return result
}

/** Renews a session with at most one API refresh per refresh token, shared by concurrent callers. */
export function renewSession(refreshToken: string): Promise<RenewalResult> {
  sweep(Date.now())
  const key = keyOf(refreshToken)

  const cached = recent.get(key)
  if (cached) return Promise.resolve(cached.result)

  const pending = inFlight.get(key)
  if (pending) return pending

  const refreshing = callRefresh(refreshToken).then((result) => settle(key, result))
  inFlight.set(key, refreshing)
  return refreshing
}

/** Test-only: forget every pending and cached renewal. */
export function resetRenewalState(): void {
  inFlight.clear()
  recent.clear()
}
