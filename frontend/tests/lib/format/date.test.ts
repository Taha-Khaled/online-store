import { describe, expect, it } from 'vitest'
import { formatCairoDate } from '@/lib/format/date'

describe('formatCairoDate', () => {
  it('shows a winter UTC time as Cairo standard time (UTC+2)', () => {
    expect(formatCairoDate('2026-01-15T10:00:00Z')).toBe('15 Jan 2026, 12:00')
  })

  it('shows a summer UTC time as Cairo daylight time (UTC+3)', () => {
    expect(formatCairoDate('2026-07-15T10:00:00Z')).toBe('15 Jul 2026, 13:00')
  })

  it('moves to the next Cairo day when needed and accepts a Date', () => {
    expect(formatCairoDate(new Date('2026-11-29T22:30:00Z'))).toBe('30 Nov 2026, 00:30')
  })
})
