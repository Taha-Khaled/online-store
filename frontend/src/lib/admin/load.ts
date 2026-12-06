import 'server-only'
import { redirect } from 'next/navigation'
import { isApiError } from '@/lib/api/errors'

/**
 * Runs an admin page's API reads. A 401 means the session is no longer valid: clear it, log in and
 * come back to `path` (005 R1). Other errors reach the error page.
 */
export async function loadAdminPage<T>(path: string, load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(path)}`)
    throw error
  }
}
