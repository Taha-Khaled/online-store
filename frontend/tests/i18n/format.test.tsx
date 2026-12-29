import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createI18n, formatNumber, interpolate, interpolateNodes, isolate, plural, type PluralForms } from '@/i18n/format'

const NBSP = '\u00a0'

/** Arabic forms as the dictionaries write them: all six CLDR categories. */
const products: PluralForms = {
  zero: 'لا توجد منتجات',
  one: 'منتج واحد',
  two: 'منتجان',
  few: '{count} منتجات',
  many: '{count} منتجًا',
  other: '{count} منتج',
}

describe('interpolate', () => {
  it('fills placeholders and leaves unknown ones', () => {
    expect(interpolate('Page {page} of {total}', { page: 2, total: 5 })).toBe('Page 2 of 5')
    expect(interpolate('Hello {name}')).toBe('Hello {name}')
    expect(interpolate('{a}{a}', { a: 'x' })).toBe('xx')
  })
})

describe('interpolateNodes', () => {
  it('puts React nodes in place of placeholders and keeps unknown ones', () => {
    const { container } = render(<p>{interpolateNodes('Order {number} is {state}', { number: <bdi>ORD-1</bdi> })}</p>)
    expect(container.innerHTML).toBe('<p>Order <bdi>ORD-1</bdi> is {state}</p>')
  })
})

describe('plural', () => {
  it.each([
    [0, 'لا توجد منتجات'],
    [1, 'منتج واحد'],
    [2, 'منتجان'],
    [3, '3 منتجات'],
    [10, '10 منتجات'],
    [11, '11 منتجًا'],
    [99, '99 منتجًا'],
    [100, '100 منتج'],
    [103, '103 منتجات'],
  ])('Arabic: %i → %s', (count, expected) => {
    expect(plural('ar', products, count)).toBe(expected)
  })

  it.each([
    [0, '0 products'],
    [1, '1 product'],
    [2, '2 products'],
    [11, '11 products'],
  ])('English: %i → %s', (count, expected) => {
    expect(plural('en', { one: '{count} product', other: '{count} products' }, count)).toBe(expected)
  })

  it('falls back to `other` for a missing form and fills extra variables', () => {
    expect(plural('ar', { one: 'one {count}', other: '{count} {thing}' }, 2, { thing: 'x' })).toBe('2 x')
  })
})

describe('formatNumber', () => {
  it('groups digits in both languages, Latin digits in Arabic', () => {
    expect(formatNumber(1234)).toBe('1,234')
    expect(formatNumber(1234, 'ar')).toBe('1,234')
    expect(formatNumber(1234, 'ar')).not.toMatch(/[\u0660-\u0669]/)
  })
})

describe('createI18n', () => {
  const dictionary = { greeting: 'Hello {name}' }

  it('formats money, numbers and dates in Arabic with Latin digits, right to left', () => {
    const i18n = createI18n('ar', dictionary)
    expect(i18n.locale).toBe('ar')
    expect(i18n.dir).toBe('rtl')
    expect(i18n.t).toBe(dictionary)
    expect(i18n.money(650)).toContain(`650.00${NBSP}ج.م.`)
    expect(i18n.number(1500)).toBe('1,500')
    expect(i18n.date('2026-01-15T10:00:00Z')).toBe('15 يناير 2026 في 12:00 م')
    expect(i18n.plural(products, 2)).toBe('منتجان')
  })

  it('keeps the English formats, left to right', () => {
    const i18n = createI18n('en', dictionary)
    expect(i18n.dir).toBe('ltr')
    expect(i18n.money(650)).toBe(`EGP${NBSP}650.00`)
    expect(i18n.date('2026-01-15T10:00:00Z')).toBe('15 Jan 2026, 12:00')
    expect(i18n.format(i18n.t.greeting, { name: 'Sara' })).toBe('Hello Sara')
  })
})

describe('isolate', () => {
  it('wraps a data value in first-strong isolate marks, the text form of <bdi>', () => {
    expect(isolate('men-t-shirts')).toBe('\u2068men-t-shirts\u2069')
    expect(interpolate('الاسم بقى {name}.', { name: isolate('Tees') })).toBe('الاسم بقى \u2068Tees\u2069.')
  })
})
