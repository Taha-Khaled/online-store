import { describe, expect, it } from 'vitest'
import {
  checkRange,
  defaultRange,
  parseDashboardRange,
  REVERSED_MESSAGE,
  TOO_LONG_MESSAGE,
} from '@/lib/admin/dashboard/range'
import { ar } from '@/i18n/dictionaries/ar'

// 3 Dec 2026, 10:00 in Cairo (UTC+2).
const NOW = new Date('2026-12-03T08:00:00Z')

describe('defaultRange', () => {
  it('is the last 30 Cairo days, today included', () => {
    expect(defaultRange(NOW)).toEqual({ from: '2026-11-04', to: '2026-12-03' })
  })

  it('uses the Cairo date, not the UTC one, just after Cairo midnight', () => {
    // 22:30 UTC on 2 Dec is already 3 Dec in Cairo.
    expect(defaultRange(new Date('2026-12-02T22:30:00Z')).to).toBe('2026-12-03')
  })
})

describe('parseDashboardRange', () => {
  it('uses the default range when the address has none, as a UTC range ending at the start of tomorrow', () => {
    expect(parseDashboardRange({}, NOW)).toEqual({
      ok: true,
      range: { from: '2026-11-04', to: '2026-12-03' },
      utc: { from: '2026-11-03T22:00:00.000Z', to: '2026-12-03T22:00:00.000Z' },
    })
  })

  it('reads both dates from the address', () => {
    expect(parseDashboardRange({ from: '2026-07-01', to: '2026-07-31' }, NOW)).toEqual({
      ok: true,
      range: { from: '2026-07-01', to: '2026-07-31' },
      utc: { from: '2026-06-30T21:00:00.000Z', to: '2026-07-31T21:00:00.000Z' },
    })
  })

  it.each([
    ['from', { from: '2026-02-30', to: '2026-11-30' }, { from: '2026-11-04', to: '2026-11-30' }],
    ['to', { from: '2026-11-01', to: 'tomorrow' }, { from: '2026-11-01', to: '2026-12-03' }],
    ['both', { from: '', to: '31/12/2026' }, { from: '2026-11-04', to: '2026-12-03' }],
  ])('falls back for an invalid %s alone', (_, params, range) => {
    expect(parseDashboardRange(params, NOW)).toMatchObject({ ok: true, range })
  })

  it('refuses a reversed range on the start date, keeping what was asked', () => {
    expect(parseDashboardRange({ from: '2026-12-01', to: '2026-11-01' }, NOW)).toEqual({
      ok: false,
      range: { from: '2026-12-01', to: '2026-11-01' },
      field: 'from',
      message: REVERSED_MESSAGE,
    })
  })
})

describe('checkRange (366 days at most, as the API measures in UTC)', () => {
  it('accepts a single day', () => {
    expect(checkRange({ from: '2026-12-03', to: '2026-12-03' }).ok).toBe(true)
  })

  it('accepts 366 days and refuses 367 on the end date', () => {
    expect(checkRange({ from: '2025-12-01', to: '2026-12-01' }).ok).toBe(true)
    expect(checkRange({ from: '2025-11-30', to: '2026-12-01' })).toMatchObject({ ok: false, field: 'to', message: TOO_LONG_MESSAGE })
  })

  it('measures across both DST changes in UTC (23- and 25-hour days cancel out over a year)', () => {
    // 1 Jan – 1 Jan next year: 366 days, crossing the April and October changes.
    expect(checkRange({ from: '2026-01-01', to: '2027-01-01' }).ok).toBe(true)
    expect(checkRange({ from: '2026-01-01', to: '2027-01-02' }).ok).toBe(false)
  })
})

describe('range messages in Arabic', () => {
  it('explains a reversed or too long range in the language given', () => {
    expect(checkRange({ from: '2026-12-10', to: '2026-12-01' }, ar.admin.dateRange)).toMatchObject({ ok: false, message: ar.admin.dateRange.reversed })
    expect(checkRange({ from: '2025-01-01', to: '2026-12-03' }, ar.admin.dateRange)).toMatchObject({ ok: false, message: 'الفترة متزيدش عن 366 يوم.' })
    expect(parseDashboardRange({ from: '2026-12-10', to: '2026-12-01' }, NOW, ar.admin.dateRange)).toMatchObject({ message: ar.admin.dateRange.reversed })
  })
})