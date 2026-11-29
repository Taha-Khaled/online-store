const egp = new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' })

/** Formats an amount in Egyptian pounds, e.g. 350 → "EGP 350.00" (non-breaking space). */
export function formatMoney(amount: number): string {
  return egp.format(amount)
}
