import type { OrderStatus } from '@/lib/api/types'

// The buttons that move an order on (specs/007-frontend-admin/data-model.md "Order status actions";
// research R9). Only the statuses the API allows next get a button. Pure.

export interface OrderStatusAction {
  status: OrderStatus
  label: string
  /** Set when the admin must confirm first. */
  confirmation?: string
}

const LABELS: Partial<Record<OrderStatus, string>> = {
  Confirmed: 'Confirm',
  Shipped: 'Ship',
  Delivered: 'Deliver',
  Cancelled: 'Cancel',
}

export function cancelConfirmation(orderNumber: string): string {
  return `Cancel order ${orderNumber}? The items go back to stock.`
}

/** One action per allowed next status, in the API's order; Pending is never a target. */
export function orderStatusActions(orderNumber: string, allowedNextStatuses: readonly OrderStatus[]): OrderStatusAction[] {
  return allowedNextStatuses.flatMap<OrderStatusAction>((status) => {
    const label = LABELS[status]
    if (!label) return []
    return status === 'Cancelled' ? [{ status, label, confirmation: cancelConfirmation(orderNumber) }] : [{ status, label }]
  })
}
