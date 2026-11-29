export interface StoredCookie {
  name: string
  value: string
  options: Record<string, unknown>
}

type CookieInput = string | ({ name: string; value: string } & Record<string, unknown>)

/** In-memory stand-in for the `next/headers` cookie store, NextRequest.cookies and NextResponse.cookies. */
export function createCookieJar(initial: Record<string, string> = {}) {
  const store = new Map<string, StoredCookie>()
  for (const [name, value] of Object.entries(initial)) {
    store.set(name, { name, value, options: {} })
  }

  return {
    get(name: string) {
      const cookie = store.get(name)
      return cookie ? { name: cookie.name, value: cookie.value } : undefined
    },
    getAll() {
      return [...store.values()].map(({ name, value }) => ({ name, value }))
    },
    has(name: string) {
      return store.has(name)
    },
    set(nameOrCookie: CookieInput, value?: string, options: Record<string, unknown> = {}) {
      if (typeof nameOrCookie === 'string') {
        store.set(nameOrCookie, { name: nameOrCookie, value: value ?? '', options })
        return
      }
      const { name, value: cookieValue, ...rest } = nameOrCookie
      store.set(name, { name, value: cookieValue, options: rest })
    },
    delete(name: string) {
      store.delete(name)
    },
    /** Test helper: the options a cookie was last written with. */
    options(name: string) {
      return store.get(name)?.options
    },
  }
}

export type CookieJar = ReturnType<typeof createCookieJar>
