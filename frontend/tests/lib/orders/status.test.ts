import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { orderStatusLabel, orderStatusVariant } from '@/lib/orders/status'

describe('order status labels (FR-032)', () => {
  it.each([
    ['Pending', 'Pending', 'secondary'],
    ['Confirmed', 'Confirmed', 'default'],
    ['Shipped', 'Shipped', 'default'],
    ['Delivered', 'Delivered', 'outline'],
    ['Cancelled', 'Cancelled', 'destructive'],
  ] as const)('shows %s as "%s" (%s)', (status, label, variant) => {
    expect(orderStatusLabel(status)).toBe(label)
    expect(orderStatusVariant(status)).toBe(variant)
  })

  it.each([
    ['Pending', 'مستني التأكيد'],
    ['Confirmed', 'اتأكد'],
    ['Shipped', 'اتشحن'],
    ['Delivered', 'اتسلم'],
    ['Cancelled', 'اتلغى'],
  ] as const)('shows %s in Arabic as "%s"', (status, label) => {
    expect(orderStatusLabel(status, ar.orders.status)).toBe(label)
  })
})
