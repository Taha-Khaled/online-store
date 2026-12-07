'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { AdminActionResult, CodeMessages } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { changeOrderStatus } from '@/lib/api/admin/orders'
import { isApiError } from '@/lib/api/errors'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { orderStatusLabel } from '@/lib/orders/status'
import { ORDER_STATUSES } from './list-query'

// Order status changes (specs/007-frontend-admin/contracts/server-actions.md "Orders"; research R9).
// The API decides which moves are allowed; a stale page is refreshed so the current status and its
// actions appear. Cancelling returns stock, so the whole layout (store pages included) is revalidated.

const STATUS_MESSAGES: CodeMessages = {
  invalidStatusTransition: 'This order changed since you opened it. Its current status is shown.',
  orderConflict: 'Please try again.',
  orderNotFound: 'This order no longer exists.',
}

const statusChangeSchema = z.object({
  orderId: z.number().refine(isUrlId),
  status: z.enum(ORDER_STATUSES),
})

/** Moves an order to one of the statuses the API allows next. */
export async function changeOrderStatusAction(input: unknown): Promise<AdminActionResult> {
  const parsed = statusChangeSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE }
  const { orderId, status } = parsed.data

  try {
    await changeOrderStatus(orderId, status)
  } catch (error) {
    const failure = apiFailure(error, `/admin/orders/${orderId}`, STATUS_MESSAGES)
    if (isApiError(error) && error.code === 'invalidStatusTransition') revalidatePath('/', 'layout')
    return failure
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: `The order is now ${orderStatusLabel(status)}.` }
}
