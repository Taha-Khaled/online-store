// Cairo calendar dates for the admin date ranges (specs/007-frontend-admin/research.md R2). The
// admin picks Cairo dates; the API wants UTC instants. Egypt observes daylight saving time, so the
// offset is read from Intl for each instant — no date library. Pure.

const CAIRO = 'Africa/Cairo'
const DAY_MS = 86_400_000

const calendar = new Intl.DateTimeFormat('en-US', { timeZone: CAIRO, year: 'numeric', month: '2-digit', day: '2-digit' })
const offsetFormat = new Intl.DateTimeFormat('en-US', { timeZone: CAIRO, timeZoneName: 'longOffset' })

/** True for a real calendar date written `YYYY-MM-DD`. */
export function isCairoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** The Cairo calendar date (`YYYY-MM-DD`) of an instant. */
export function formatCairoDay(instant: Date | string): string {
  const parts = calendar.formatToParts(typeof instant === 'string' ? new Date(instant) : instant)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** Today in Cairo. */
export function cairoToday(now: Date = new Date()): string {
  return formatCairoDay(now)
}

/** A calendar date moved by whole days (`2026-12-31` + 1 → `2027-01-01`). */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Cairo's offset from UTC, in minutes, at an instant ("GMT+03:00" → 180). Cairo is always ahead of UTC. */
function cairoOffsetMinutes(instant: number): number {
  const name = offsetFormat.formatToParts(new Date(instant)).find((p) => p.type === 'timeZoneName')!.value
  const [, hours, minutes] = /GMT\+(\d{2}):(\d{2})/.exec(name)!
  return Number(hours) * 60 + Number(minutes)
}

/**
 * The UTC instant at which a Cairo day starts. On the spring-forward day midnight does not exist,
 * so the day starts at 01:00; checking the offset again at the first guess handles that.
 */
export function cairoDayStartUtc(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const midnightAsUtc = Date.UTC(year, month - 1, day)
  const firstGuess = midnightAsUtc - cairoOffsetMinutes(midnightAsUtc) * 60_000
  const start = midnightAsUtc - cairoOffsetMinutes(firstGuess) * 60_000
  return new Date(start).toISOString()
}

/** A Cairo range, both days included, as the API's UTC range (`to` exclusive: the next day's start). */
export function cairoRangeToUtc(from: string, to: string): { from: string; to: string } {
  return { from: cairoDayStartUtc(from), to: cairoDayStartUtc(addDays(to, 1)) }
}
