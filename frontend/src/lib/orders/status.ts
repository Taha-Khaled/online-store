import type { OrderStatus } from '@/lib/api/types'

// One label and one badge style per status, used everywhere orders are shown (spec FR-032;
// data-model.md "Order status labels"). Pure.

export type StatusBadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive'

const STATUSES: Record<OrderStatus, { label: string; variant: StatusBadgeVariant }> = {
  Pending: { label: 'Pending', variant: 'secondary' },
  Confirmed: { label: 'Confirmed', variant: 'default' },
  Shipped: { label: 'Shipped', variant: 'default' },
  Delivered: { label: 'Delivered', variant: 'outline' },
  Cancelled: { label: 'Cancelled', variant: 'destructive' },
}

export function orderStatusLabel(status: OrderStatus): string {
  return STATUSES[status].label
}

export function orderStatusVariant(status: OrderStatus): StatusBadgeVariant {
  return STATUSES[status].variant
}
