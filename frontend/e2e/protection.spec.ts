import { expect, loginAs, submitLogin, test } from './fixtures'

// US4 (spec AC9–AC10). Route checks are UX only; the API remains the authority.

test('the admin lands on /admin after logging in (AC9)', async ({ page }) => {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')
  await expect(page.getByRole('heading', { name: 'Admin area' })).toBeVisible()
})

test('a customer opening /admin sees the not-allowed page with status 403 (AC9)', async ({ page }) => {
  await loginAs(page, 'customer')
  await expect(page).toHaveURL('/')
  const response = await page.goto('/admin')
  expect(response?.status()).toBe(403)
  await expect(page).toHaveURL('/admin')
  await expect(page.getByRole('heading', { name: 'Not allowed' })).toBeVisible()
  await page.getByRole('link', { name: 'Go to the home page' }).click()
  await expect(page).toHaveURL('/')
})

test('a visitor opening /account is sent to login and back to /account afterwards (AC9)', async ({ page }) => {
  await page.goto('/account')
  await expect(page).toHaveURL('/login?returnUrl=%2Faccount')
  await submitLogin(page, 'customer')
  await expect(page).toHaveURL('/account')
  await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible()
})

test('a visitor opening /admin is sent to login', async ({ page }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL('/login?returnUrl=%2Fadmin')
})

test('a logged-in admin opening /login or /account is sent to /admin (AC9)', async ({ page }) => {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')
  await page.goto('/login')
  await expect(page).toHaveURL('/admin')
  await page.goto('/account')
  await expect(page).toHaveURL('/admin')
})

test('a logged-in customer opening /login goes home', async ({ page }) => {
  await loginAs(page, 'customer')
  await expect(page).toHaveURL('/')
  await page.goto('/login')
  await expect(page).toHaveURL('/')
})

for (const target of ['https://evil.com', '//evil.com']) {
  test(`a returnUrl of ${target} is ignored and the user lands on the home page (AC10)`, async ({ page }) => {
    await page.goto(`/login?returnUrl=${encodeURIComponent(target)}`)
    await submitLogin(page, 'customer')
    await expect(page).toHaveURL('/')
  })
}
