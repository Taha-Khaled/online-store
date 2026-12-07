import 'server-only'
import { redirect } from 'next/navigation'
import { isApiError } from '@/lib/api/errors'
import { type AdminActionFailure, type CodeMessages, toFailure } from './action-result'

/**
 * A failed API call in an admin Server Action: a 401 ends the session and comes back to `path`
 * (005 R1); other API errors become the action's result; anything else is rethrown.
 */
export function apiFailure(error: unknown, path: string, messages: CodeMessages, fields: readonly string[] = []): AdminActionFailure {
  if (!isApiError(error)) throw error
  if (error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(path)}`)
  return toFailure(error, messages, fields)
}
