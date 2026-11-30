// `returnUrl` is followed only when it is a relative path on this site (FR-014, research R7).
// Pure: used by the login page, the Server Actions, the proxy and the session-ended handler.

const CHECK_ORIGIN = 'http://return-url.check'
const AUTH_PAGES = new Set(['/login', '/register'])
// eslint-disable-next-line no-control-regex -- control characters are exactly what is rejected
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/

function decodeOnce(raw: string): string | null {
  try {
    return decodeURIComponent(raw)
  } catch {
    return null
  }
}

function isSafeRelativePath(value: string): boolean {
  if (!value.startsWith('/')) return false
  if (value.startsWith('//') || value.includes('\\')) return false
  if (CONTROL_CHARACTERS.test(value)) return false
  const url = new URL(value, CHECK_ORIGIN)
  return url.origin === CHECK_ORIGIN && !AUTH_PAGES.has(url.pathname)
}

/** The decoded path when it is a safe, useful relative path on this site; otherwise `fallback`. */
export function safeReturnUrl(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback
  const value = decodeOnce(raw)
  return value !== null && isSafeRelativePath(value) ? value : fallback
}
