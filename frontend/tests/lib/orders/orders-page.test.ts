import { describe, expect, it } from 'vitest'
import { ordersPageHref, parseOrdersPage } from '@/lib/orders/orders-page'

describe('parseOrdersPage', () => {
  it.each([
    ['1', 1],
    ['3', 3],
  ])('reads %s', (value, page) => {
    expect(parseOrdersPage(value)).toBe(page)
  })

  it.each([undefined, '', '0', '-2', '1.5', 'abc', '100001'])('falls back to page 1 for %j', (value) => {
    expect(parseOrdersPage(value)).toBe(1)
  })
})

describe('ordersPageHref', () => {
  it('keeps page 1 out of the address', () => {
    expect(ordersPageHref(1)).toBe('/account/orders')
    expect(ordersPageHref(2)).toBe('/account/orders?page=2')
  })
})
