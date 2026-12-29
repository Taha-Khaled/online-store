import { describe, expect, it } from 'vitest'
import { REVERSED_MESSAGE } from '@/lib/admin/dashboard/range'
import { adminOrdersHref, parseAdminOrderQuery, type AdminOrderListQuery } from '@/lib/admin/orders/list-query'
import { ar } from '@/i18n/dictionaries/ar'

const DEFAULTS: AdminOrderListQuery = { status: undefined, search: undefined, from: undefined, to: undefined, page: 1 }

describe('parseAdminOrderQuery (data-model.md "URL state" /admin/orders)', () => {
  it('uses the defaults for an empty address and sends no dates', () => {
    expect(parseAdminOrderQuery({})).toEqual({
      query: DEFAULTS,
      api: { status: undefined, search: undefined, from: undefined, to: undefined, page: 1 },
    })
  })

  it('reads every valid value and sends the Cairo days as the UTC range (summer, UTC+3)', () => {
    expect(
      parseAdminOrderQuery({ status: 'Confirmed', search: '  ORD-0008 ', from: '2026-07-01', to: '2026-07-31', page: '2' }),
    ).toEqual({
      query: { status: 'Confirmed', search: 'ORD-0008', from: '2026-07-01', to: '2026-07-31', page: 2 },
      api: { status: 'Confirmed', search: 'ORD-0008', from: '2026-06-30T21:00:00.000Z', to: '2026-07-31T21:00:00.000Z', page: 2 },
    })
  })

  it('converts winter days at UTC+2 and sends a lone end date', () => {
    expect(parseAdminOrderQuery({ to: '2026-12-01' }).api).toMatchObject({ from: undefined, to: '2026-12-01T22:00:00.000Z' })
  })

  it('sends a lone start date', () => {
    expect(parseAdminOrderQuery({ from: '2026-12-01' }).api).toMatchObject({ from: '2026-11-30T22:00:00.000Z', to: undefined })
  })

  it('accepts a one-day range', () => {
    const parsed = parseAdminOrderQuery({ from: '2026-12-01', to: '2026-12-01' })
    expect(parsed.rangeMessage).toBeUndefined()
    expect(parsed.api).toMatchObject({ from: '2026-11-30T22:00:00.000Z', to: '2026-12-01T22:00:00.000Z' })
  })

  it('takes the first value of a repeated parameter', () => {
    expect(parseAdminOrderQuery({ status: ['Shipped', 'Pending'] }).query.status).toBe('Shipped')
  })

  const VALID = { status: 'Pending', search: 'a@b.c', from: '2026-11-01', to: '2026-11-30', page: '3' }
  const PARSED: AdminOrderListQuery = { status: 'Pending', search: 'a@b.c', from: '2026-11-01', to: '2026-11-30', page: 3 }

  it.each([
    ['status', 'pending'],
    ['status', 'Refunded'],
    ['search', '   '],
    ['search', 'x'.repeat(101)],
    ['from', '2026-02-30'],
    ['from', '01/11/2026'],
    ['to', '2026-13-01'],
    ['to', 'tomorrow'],
    ['page', '0'],
    ['page', '1.5'],
    ['page', 'two'],
  ] as const)('drops an invalid %s (%s) alone and keeps the others', (key, value) => {
    const parsed = parseAdminOrderQuery({ ...VALID, [key]: value })
    expect(parsed.query).toEqual({ ...PARSED, [key]: DEFAULTS[key] })
    expect(parsed.rangeMessage).toBeUndefined()
  })

  it('drops a reversed range with a message and keeps the other values', () => {
    const parsed = parseAdminOrderQuery({ ...VALID, from: '2026-12-02', to: '2026-12-01' })
    expect(parsed.rangeMessage).toBe(REVERSED_MESSAGE)
    expect(parsed.query).toEqual({ ...PARSED, from: undefined, to: undefined })
    expect(parsed.api).toMatchObject({ status: 'Pending', search: 'a@b.c', from: undefined, to: undefined, page: 3 })
  })
})

describe('adminOrdersHref', () => {
  it('is the bare path for the defaults', () => {
    expect(adminOrdersHref(DEFAULTS)).toBe('/admin/orders')
  })

  it('keeps every set value', () => {
    expect(adminOrdersHref({ status: 'Cancelled', search: 'ORD 1', from: '2026-11-01', to: '2026-11-30', page: 2 })).toBe(
      '/admin/orders?status=Cancelled&search=ORD+1&from=2026-11-01&to=2026-11-30&page=2',
    )
  })

  it('round-trips through the parser', () => {
    const query: AdminOrderListQuery = { status: 'Shipped', search: 'x@y.z', from: '2026-03-01', to: '2026-04-01', page: 4 }
    const params = Object.fromEntries(new URL(adminOrdersHref(query), 'http://store').searchParams)
    expect(parseAdminOrderQuery(params).query).toEqual(query)
  })
})

describe('order list query in Arabic', () => {
  it('explains a reversed range in Arabic', () => {
    expect(parseAdminOrderQuery({ from: '2026-04-10', to: '2026-04-01' }, ar.admin.dateRange).rangeMessage).toBe(ar.admin.dateRange.reversed)
  })
})
