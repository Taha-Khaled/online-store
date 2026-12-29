import { describe, expect, it } from 'vitest'
import { cancelConfirmation, orderStatusActions } from '@/lib/admin/orders/status-actions'
import { ar } from '@/i18n/dictionaries/ar'
import { isolate } from '@/i18n/format'

describe('orderStatusActions (data-model.md "Order status actions")', () => {
  it('offers Confirm and Cancel for a Pending order, Cancel asking first', () => {
    expect(orderStatusActions('ORD-0008', ['Confirmed', 'Cancelled'])).toEqual([
      { status: 'Confirmed', label: 'Confirm' },
      { status: 'Cancelled', label: 'Cancel', confirmation: `Cancel order ${isolate('ORD-0008')}? The items go back to stock.` },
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
    expect(cancelConfirmation('ORD-0042')).toBe(`Cancel order ${isolate('ORD-0042')}? The items go back to stock.`)
  })
})

describe('order status actions in Arabic', () => {
  const m = ar.admin.orders.actions

  it('labels every move and the cancel confirmation in Arabic', () => {
    expect(orderStatusActions('ORD-0008', ['Confirmed', 'Cancelled'], m)).toEqual([
      { status: 'Confirmed', label: 'أكد' },
      { status: 'Cancelled', label: 'الغِ', confirmation: `تلغي الطلب ${isolate('ORD-0008')}؟ المنتجات هترجع للمخزون.` },
    ])
    expect(orderStatusActions('ORD-0008', ['Shipped'], m)).toEqual([{ status: 'Shipped', label: 'اشحن' }])
    expect(orderStatusActions('ORD-0008', ['Delivered', 'Pending'], m)).toEqual([{ status: 'Delivered', label: 'سلّم' }])
    expect(cancelConfirmation('ORD-0001', m)).toBe(`تلغي الطلب ${isolate('ORD-0001')}؟ المنتجات هترجع للمخزون.`)
  })
})
