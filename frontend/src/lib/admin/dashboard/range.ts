import { addDays, cairoRangeToUtc, cairoToday, isCairoDate } from '../cairo-dates'

// The dashboard's date range (specs/007-frontend-admin/data-model.md "Form models" Dashboard range
// `from`, `to`; "URL state" `/admin`; research R2). Cairo calendar dates in the address, the API's
// UTC range for the request. Pure: the range form checks the same rules in the browser.

/** "The last 30 days", today included. */
export const DEFAULT_DAYS = 30
/** The API refuses a longer range (004 contract "Dashboard"). */
export const MAX_RANGE_DAYS = 366

const MAX_RANGE_MS = MAX_RANGE_DAYS * 86_400_000

export interface CairoRange {
  /** `YYYY-MM-DD`, Cairo, included. */
  from: string
  /** `YYYY-MM-DD`, Cairo, included. */
  to: string
}

export type RangeCheck =
  | { ok: true; range: CairoRange; utc: { from: string; to: string } }
  | { ok: false; range: CairoRange; field: 'from' | 'to'; message: string }

export const REVERSED_MESSAGE = 'The start date must be on or before the end date.'
export const TOO_LONG_MESSAGE = `The range can be at most ${MAX_RANGE_DAYS} days.`

export function defaultRange(now: Date = new Date()): CairoRange {
  const to = cairoToday(now)
  return { from: addDays(to, -(DEFAULT_DAYS - 1)), to }
}

/**
 * Checks a range the way the API will: start not after end, and the UTC span (which is what the API
 * measures; a DST day is 23 or 25 hours) at most 366 days.
 */
export function checkRange(range: CairoRange): RangeCheck {
  if (range.from > range.to) return { ok: false, range, field: 'from', message: REVERSED_MESSAGE }
  const utc = cairoRangeToUtc(range.from, range.to)
  if (Date.parse(utc.to) - Date.parse(utc.from) > MAX_RANGE_MS) {
    return { ok: false, range, field: 'to', message: TOO_LONG_MESSAGE }
  }
  return { ok: true, range, utc }
}

/** The range from the address: each value that is not a real date falls back to its default alone. */
export function parseDashboardRange(params: { from?: string; to?: string }, now: Date = new Date()): RangeCheck {
  const defaults = defaultRange(now)
  return checkRange({
    from: params.from && isCairoDate(params.from) ? params.from : defaults.from,
    to: params.to && isCairoDate(params.to) ? params.to : defaults.to,
  })
}
