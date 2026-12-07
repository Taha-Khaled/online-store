import { expect, openAsAdmin, test } from './fixtures'

// 007 security review (T036, spec AC 12): with an admin session, no token is readable by browser
// scripts or sent in a page, and admin pages are never stored by the browser or a shared cache.

const ADMIN_PAGES = ['/admin', '/admin/products', '/admin/products/1', '/admin/categories', '/admin/orders', '/admin/orders/1']

test('admin pages are private and uncacheable, and never carry the session tokens', async ({ page, context }) => {
  await openAsAdmin(page, '/admin')
  const cookies = Object.fromEntries((await context.cookies()).map((cookie) => [cookie.name, cookie]))
  const tokens = [cookies.store_at?.value, cookies.store_rt?.value]
  expect(tokens.every(Boolean), 'the admin session cookies exist').toBe(true)
  for (const name of ['store_at', 'store_rt', 'store_user']) expect(cookies[name].httpOnly, `${name} is httpOnly`).toBe(true)

  for (const path of ADMIN_PAGES) {
    const response = await page.goto(path)
    expect(response?.status(), path).toBe(200)
    expect(response?.headers()['cache-control'], `${path} cache-control`).toMatch(/private.*no-store|no-store.*private/)
    const html = await response!.text()
    for (const token of tokens) expect(html.includes(token!), `${path} contains a session token`).toBe(false)

    const visibleToScripts = await page.evaluate(() => ({
      cookies: document.cookie,
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }))
    expect(visibleToScripts.cookies, path).not.toContain('store_')
    expect(visibleToScripts.local, path).toEqual([])
    expect(visibleToScripts.session, path).toEqual([])
  }
})
