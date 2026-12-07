import { describe, expect, it } from 'vitest'
import { addDays, cairoDayStartUtc, cairoRangeToUtc, cairoToday, formatCairoDay, isCairoDate } from '@/lib/admin/cairo-dates'

// Egypt in 2026 (tz data 2026e): UTC+2 in winter, UTC+3 from Fri 24 Apr (00:00 → 01:00) until the end
// of Thu 29 Oct (24:00 → 23:00).

describe('cairoDayStartUtc', () => {
  it.each([
    ['winter (UTC+2)', '2026-12-01', '2026-11-30T22:00:00.000Z'],
    ['summer (UTC+3)', '2026-07-01', '2026-06-30T21:00:00.000Z'],
    ['the day before spring forward', '2026-04-23', '2026-04-22T22:00:00.000Z'],
    ['spring forward: no midnight, the day starts at 01:00 (UTC+3)', '2026-04-24', '2026-04-23T22:00:00.000Z'],
    ['the day after spring forward', '2026-04-25', '2026-04-24T21:00:00.000Z'],
    ['fall back: the 25-hour day starts on summer time', '2026-10-29', '2026-10-28T21:00:00.000Z'],
    ['the day after fall back', '2026-10-30', '2026-10-29T22:00:00.000Z'],
    ['new year', '2027-01-01', '2026-12-31T22:00:00.000Z'],
  ])('%s', (_, date, utc) => {
    expect(cairoDayStartUtc(date)).toBe(utc)
  })
})

describe('cairoRangeToUtc', () => {
  it('includes both days: to is the start of the day after (data-model.md examples)', () => {
    expect(cairoRangeToUtc('2026-11-01', '2026-11-30')).toEqual({
      from: '2026-10-31T22:00:00.000Z',
      to: '2026-11-30T22:00:00.000Z',
    })
  })

  it('handles a range across the fall-back change and a month end', () => {
    expect(cairoRangeToUtc('2026-10-29', '2026-10-31')).toEqual({
      from: '2026-10-28T21:00:00.000Z',
      to: '2026-10-31T22:00:00.000Z',
    })
  })

  it('handles a one-day range on the spring-forward day (23 hours long)', () => {
    const { from, to } = cairoRangeToUtc('2026-04-24', '2026-04-24')
    expect(Date.parse(to) - Date.parse(from)).toBe(23 * 3_600_000)
  })
})

describe('addDays', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-11-30', -29, '2026-11-01'],
  ])('%s %+d → %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected)
  })
})

describe('formatCairoDay and cairoToday', () => {
  it('reads the Cairo date of an instant', () => {
    // 22:30 UTC on 30 Nov is already 1 Dec in Cairo.
    expect(formatCairoDay('2026-11-30T22:30:00Z')).toBe('2026-12-01')
    expect(formatCairoDay(new Date('2026-07-01T20:59:00Z'))).toBe('2026-07-01')
    expect(cairoToday(new Date('2026-07-01T21:00:00Z'))).toBe('2026-07-02')
  })
})

describe('isCairoDate', () => {
  it.each(['2026-02-28', '2028-02-29', '2026-12-31'])('accepts %s', (value) => {
    expect(isCairoDate(value)).toBe(true)
  })

  it.each(['2026-02-30', '2026-13-01', '2026-1-1', 'abc', '', '2026-02-29'])('refuses %j', (value) => {
    expect(isCairoDate(value)).toBe(false)
  })
})
