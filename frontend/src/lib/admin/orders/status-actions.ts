import { adminEn } from '@/i18n/dictionaries/admin-en'
import { interpolate, isolate } from '@/i18n/format'
import type { OrderStatus } from '@/lib/api/types'

// The buttons that move an order on (specs/007-frontend-admin/data-model.md "Order status actions";
// research R9). Only the statuses the API allows next get a button. Pure. Text comes from the
// admin's dictionary (`t.admin.orders.actions`); English by default.

export interface OrderStatusAction {
  status: OrderStatus
  label: string
  /** Set when the admin must confirm first. */
  confirmation?: string
}

export type OrderActionMessages = typeof adminEn.orders.actions

type ActionStatus = 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled'

const isActionStatus = (status: OrderStatus): status is ActionStatus => status !== 'Pending'

export function cancelConfirmation(orderNumber: string, m: OrderActionMessages = adminEn.orders.actions): string {
  return interpolate(m.cancelBody, { number: isolate(orderNumber) })
}

/** One action per allowed next status, in the API's order; Pending is never a target. */
export function orderStatusActions(
  orderNumber: string,
  allowedNextStatuses: readonly OrderStatus[],
  m: OrderActionMessages = adminEn.orders.actions,
): OrderStatusAction[] {
  return allowedNextStatuses.flatMap<OrderStatusAction>((status) => {
    if (!isActionStatus(status)) return []
    const label = m[status]
    return status === 'Cancelled' ? [{ status, label, confirmation: cancelConfirmation(orderNumber, m) }] : [{ status, label }]
  })
}
