import { describe, expect, it } from 'vitest'
import { formatMoney } from '@/lib/format/money'

const NBSP = '\u00a0'

describe('formatMoney', () => {
  it.each([
    [350, `EGP${NBSP}350.00`],
    [1234.5, `EGP${NBSP}1,234.50`],
    [0, `EGP${NBSP}0.00`],
  ])('formats %s as %s', (amount, expected) => {
    expect(formatMoney(amount)).toBe(expected)
  })
})
