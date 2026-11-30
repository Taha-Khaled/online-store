import type { BrowserContext } from '@playwright/test'
import { API_ORIGIN, expect, loginAs, test } from './fixtures'

// US5 (spec AC11, AC13) against the real API.

const SESSION_COOKIE_NAMES = ['store_at', 'store_rt', 'store_user']

async function sessionCookies(context: BrowserContext) {
  const cookies = await context.cookies()
  return Object.fromEntries(cookies.filter((c) => SESSION_COOKIE_NAMES.includes(c.name)).map((c) => [c.name, c]))
}

test('after the access token is gone, the next page load renews silently; no token is visible to scripts (AC11)', async ({
  page,
  context,
}) => {
  await loginAs(page, 'customer')
  await expect(page).toHaveURL('/')

  const before = await sessionCookies(context)
  expect(Object.keys(before).sort()).toEqual(['store_at', 'store_rt', 'store_user'])
  for (const cookie of Object.values(before)) {
    expect(cookie.httpOnly).toBe(true)
    expect(cookie.sameSite).toBe('Lax')
  }

  // Same state as an expired access token: the browser drops the cookie at its max-age.
  await context.clearCookies({ name: 'store_at' })
  await page.goto('/account')
  await expect(page).toHaveURL('/account')
  await expect(page.getByText('customer@store.local')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Demo Customer' })).toBeVisible()

  const after = await sessionCookies(context)
  expect(after.store_at?.value).toBeTruthy()
  expect(after.store_rt?.value).toBeTruthy()
  expect(after.store_rt.value).not.toBe(before.store_rt.value)

  const visibleToScripts = await page.evaluate(() => ({
    cookies: document.cookie,
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }))
  expect(visibleToScripts.cookies).not.toContain('store_')
  expect(visibleToScripts.local).toEqual([])
  expect(visibleToScripts.session).toEqual([])
})

test('logout clears the cookies and ends the session on the API; Back does not show the account page (AC13)', async ({
  page,
  context,
  request,
}) => {
  await loginAs(page, 'customer')
  await expect(page).toHaveURL('/')
  await page.goto('/account')
  await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible()
  const refreshToken = (await sessionCookies(context)).store_rt.value

  await page.getByRole('navigation', { name: 'Account' }).getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Log in' })).toBeVisible()
  expect(await sessionCookies(context)).toEqual({})

  // The API revoked the token (002: a token revoked by logout gets 401 and triggers no reuse detection).
  const refresh = await request.post(`${API_ORIGIN}/api/auth/refresh`, { data: { refreshToken } })
  expect(refresh.status()).toBe(401)

  await page.goBack()
  await expect(page).toHaveURL('/login?returnUrl=%2Faccount')
  await expect(page.getByRole('heading', { name: 'My account' })).toHaveCount(0)
})
