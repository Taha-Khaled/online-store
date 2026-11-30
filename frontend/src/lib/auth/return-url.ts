// `returnUrl` is followed only when it is a relative path on this site (FR-014, research R7).
// Pure: used by the login page, the Server Actions, the proxy and the session-ended handler.

const CHECK_ORIGIN = 'http://return-url.check'
const AUTH_PAGES = new Set(['/login', '/register'])

/** C0 control characters (U+0000–U+001F) and DEL (U+007F), e.g. CR/LF used for header injection. */
function hasControlCharacter(value: string): boolean {
  return [...value].some((char) => {
    const code = char.charCodeAt(0)
    return code < 0x20 || code === 0x7f
  })
}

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
  if (hasControlCharacter(value)) return false
  const url = new URL(value, CHECK_ORIGIN)
  return url.origin === CHECK_ORIGIN && !AUTH_PAGES.has(url.pathname)
}

/** Where a user lands by default: admins in the admin area, customers on the home page. */
export function landingPage(role: 'Customer' | 'Admin'): string {
  return role === 'Admin' ? '/admin' : '/'
}

/** The decoded path when it is a safe, useful relative path on this site; otherwise `fallback`. */
export function safeReturnUrl(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback
  const value = decodeOnce(raw)
  return value !== null && isSafeRelativePath(value) ? value : fallback
}
