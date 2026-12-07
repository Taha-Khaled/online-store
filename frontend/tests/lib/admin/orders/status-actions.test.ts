import { describe, expect, it } from 'vitest'
import { cancelConfirmation, orderStatusActions } from '@/lib/admin/orders/status-actions'

describe('orderStatusActions (data-model.md "Order status actions")', () => {
  it('offers Confirm and Cancel for a Pending order, Cancel asking first', () => {
    expect(orderStatusActions('ORD-0008', ['Confirmed', 'Cancelled'])).toEqual([
      { status: 'Confirmed', label: 'Confirm' },
      { status: 'Cancelled', label: 'Cancel', confirmation: 'Cancel order ORD-0008? The items go back to stock.' },
    ])
  })

  it('offers Ship and Cancel for a Confirmed order', () => {
    expect(orderStatusActions('ORD-1', ['Shipped', 'Cancelled']).map((a) => a.label)).toEqual(['Ship', 'Cancel'])
  })

  it('offers Deliver for a Shipped order', () => {
    expect(orderStatusActions('ORD-1', ['Delivered'])).toEqual([{ status: 'Delivered', label: 'Deliver' }])
  })

  it('offers nothing for a Delivered or Cancelled order', () => {
    expect(orderStatusActions('ORD-1', [])).toEqual([])
  })

  it('never offers a move back to Pending', () => {
    expect(orderStatusActions('ORD-1', ['Pending', 'Confirmed'])).toEqual([{ status: 'Confirmed', label: 'Confirm' }])
  })

  it('names the order in the cancel confirmation', () => {
    expect(cancelConfirmation('ORD-0042')).toBe('Cancel order ORD-0042? The items go back to stock.')
  })
})
