import { describe, expect, it } from 'vitest'
import { parseOrderId } from '@/lib/orders/order-id'

describe('parseOrderId', () => {
  it.each([
    ['1', 1],
    ['9', 9],
    ['2147483647', 2_147_483_647],
  ])('accepts %s', (value, id) => {
    expect(parseOrderId(value)).toBe(id)
  })

  it.each(['', '0', '-1', '01', '1.5', '1e3', 'abc', ' 9', '9 ', '2147483648', '99999999999'])('refuses %j', (value) => {
    expect(parseOrderId(value)).toBeNull()
  })
})
