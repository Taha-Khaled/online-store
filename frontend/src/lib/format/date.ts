const cairo = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  dateStyle: 'medium',
  timeStyle: 'short',
})

/** Shows a UTC date from the API in Cairo time (constitution V), e.g. "15 Jan 2026, 12:00". */
export function formatCairoDate(value: string | Date): string {
  return cairo.format(typeof value === 'string' ? new Date(value) : value)
}
