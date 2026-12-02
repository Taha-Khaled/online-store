import 'server-only'
import { redirect } from 'next/navigation'
import { getCart } from '@/lib/api/cart'
import { isApiError } from '@/lib/api/errors'
import type { Cart } from '@/lib/api/types'

/**
 * The customer's server cart for a page. A 401 means the session is no longer valid: the
 * session-ended handler clears it first, so login cannot bounce the user back here (005 R1).
 */
export async function loadCartForPage(returnPath: string): Promise<Cart> {
  try {
    return await getCart()
  } catch (error) {
    if (isApiError(error) && error.status === 401) {
      redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(returnPath)}`)
    }
    throw error
  }
}
