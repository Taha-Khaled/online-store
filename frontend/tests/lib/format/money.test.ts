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

describe('formatMoney in Arabic', () => {
  it.each([
    [650, '650.00'],
    [1234.5, '1,234.50'],
    [0, '0.00'],
  ])('formats %s with Latin digits and the Arabic currency label', (amount, digits) => {
    const text = formatMoney(amount, 'ar')
    expect(text).toContain(`${digits}${NBSP}ج.م.`)
    expect(text).not.toMatch(/[\u0660-\u0669]/)
  })

  it('stays English by default', () => {
    expect(formatMoney(650, 'en')).toBe(formatMoney(650))
  })
})
