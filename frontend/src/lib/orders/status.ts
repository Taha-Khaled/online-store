import { en } from '@/i18n/dictionaries/en'
import type { OrderStatus } from '@/lib/api/types'

// One label and one badge style per status, used everywhere orders are shown (spec FR-032;
// data-model.md "Order status labels"). Pure. Labels come from the visitor's dictionary; English by default.

export type StatusBadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive'

export type OrderStatusLabels = Record<OrderStatus, string>

const VARIANTS: Record<OrderStatus, StatusBadgeVariant> = {
  Pending: 'secondary',
  Confirmed: 'default',
  Shipped: 'default',
  Delivered: 'outline',
  Cancelled: 'destructive',
}

export function orderStatusLabel(status: OrderStatus, labels: OrderStatusLabels = en.orders.status): string {
  return labels[status]
}

export function orderStatusVariant(status: OrderStatus): StatusBadgeVariant {
  return VARIANTS[status]
}
