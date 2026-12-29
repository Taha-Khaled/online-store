'use server'

import { revalidatePath } from 'next/cache'
import { redirect, unstable_rethrow } from 'next/navigation'
import { z } from 'zod'
import { getCart } from '@/lib/api/cart'
import { getI18n } from '@/i18n/server'
import { type ErrorMessages, friendlyMessage, GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { type ApiError, isApiError } from '@/lib/api/errors'
import { cancelOrder, placeOrder } from '@/lib/api/orders'
import type { ActionResult } from '@/lib/cart/actions'
import type { CartChangedDetails, CartItem, CartLineStatus, OrderDetails } from '@/lib/api/types'
import { CHECKOUT_FIELDS, type CheckoutField, createCheckoutSchema, toPlaceOrderInput } from '@/lib/validation/checkout-schema'
import { apiFieldErrors, type FieldErrors, zodFieldErrors } from '@/lib/validation/field-errors'

// Checkout (specs/006-frontend-shopping/contracts/server-actions.md "placeOrderAction"; research R9).
// The order is created from the customer's server cart; the API checks stock and prevents double
// orders (003 FR-016–FR-019). Every API result has one outcome here.

export interface ChangedItem {
  name: string
  colorName: string | null
  sizeName: string | null
  status: CartLineStatus
  /** What can still be bought of this item (0 when none). */
  maxQuantity: number
}

export type PlaceOrderFailure =
  | { ok: false; fieldErrors: FieldErrors<CheckoutField> }
  | { ok: false; formError: string }
  | { ok: false; changedItems: ChangedItem[] }

const CHECKOUT_PATH = '/checkout'

function refreshLayout(): void {
  revalidatePath('/', 'layout')
}

/** The cart lines, to name the items the API reports by line id; none if the cart cannot be read. */
async function currentLines(): Promise<CartItem[]> {
  try {
    return (await getCart()).items
  } catch (error) {
    unstable_rethrow(error)
    return []
  }
}

async function changedItems(details: unknown): Promise<ChangedItem[]> {
  const reported = (details as Partial<CartChangedDetails> | undefined)?.items ?? []
  const lines = await currentLines()
  const unknownItem = (await getI18n()).t.common.anItem
  return reported.map(({ itemId, status, maxQuantity }) => {
    const line = lines.find((l) => l.itemId === itemId)
    return {
      name: line?.productName ?? unknownItem,
      colorName: line?.colorName ?? null,
      sizeName: line?.sizeName ?? null,
      status,
      maxQuantity,
    }
  })
}

function validationFailure(error: ApiError, errors: ErrorMessages): PlaceOrderFailure {
  const fieldErrors = apiFieldErrors(error.fieldErrors, CHECKOUT_FIELDS)
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors }
  return { ok: false, formError: friendlyMessage(error.code, errors) }
}

async function checkoutFailure(error: unknown): Promise<PlaceOrderFailure> {
  if (!isApiError(error)) throw error
  if (error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(CHECKOUT_PATH)}`)

  if (error.code === 'cartEmpty') {
    refreshLayout()
    redirect('/cart?notice=empty')
  }
  if (error.code === 'cartChanged') return { ok: false, changedItems: await changedItems(error.details) }
  const { errors } = (await getI18n()).t
  if (error.code === 'validationFailed') return validationFailure(error, errors)
  // checkoutConflict → "Please try again."; anything else → the generic message.
  return { ok: false, formError: friendlyMessage(error.code, errors) }
}

const cancelSchema = z.object({ orderId: z.number().int().min(1).max(2_147_483_647) })

/**
 * Cancels a Pending order (contracts/server-actions.md "cancelOrderAction"; spec FR-031). The page
 * re-renders after success and after `orderCannotBeCancelled`, so it shows the current status.
 */
export async function cancelOrderAction(input: unknown): Promise<ActionResult> {
  const parsed = cancelSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE }
  const { orderId } = parsed.data

  try {
    await cancelOrder(orderId)
  } catch (error) {
    if (!isApiError(error)) throw error
    if (error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(`/account/orders/${orderId}`)}`)
    // The status changed meanwhile (e.g. the admin confirmed it): show what it is now.
    if (error.code === 'orderCannotBeCancelled') refreshLayout()
    // orderConflict → "Please try again."; orderNotFound → "We couldn't find that order."
    return { ok: false, message: friendlyMessage(error.code, (await getI18n()).t.errors) }
  }

  refreshLayout()
  return { ok: true }
}

/** Places the order and goes to its confirmation; on failure returns what the form should show. */
export async function placeOrderAction(input: unknown): Promise<PlaceOrderFailure> {
  const parsed = createCheckoutSchema((await getI18n()).t.validation).safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors<CheckoutField>(parsed.error) }

  let order: OrderDetails
  try {
    order = await placeOrder(toPlaceOrderInput(parsed.data))
  } catch (error) {
    return checkoutFailure(error)
  }

  // The cart is now empty: the header count must follow (research R5).
  refreshLayout()
  redirect(`/account/orders/${order.id}?placed=1`)
}
