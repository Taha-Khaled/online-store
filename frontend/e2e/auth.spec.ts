import type { Page } from '@playwright/test'
import { expect, loginAs, test } from './fixtures'

// US3 against the real API (spec AC7–AC8). Registrations use unique emails, so the e2e database
// can be reused between runs.

const GENERIC_LOGIN_ERROR = 'Email or password is incorrect.'

async function registerAs(page: Page, fullName: string, email: string) {
  await page.goto('/register')
  await page.getByLabel('Full name').fill(fullName)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Phone').fill('+201001234567')
  await page.getByLabel('Password').fill('Passw0rd-e2e')
  await page.getByRole('button', { name: 'Create account' }).click()
}

const accountNav = (page: Page) => page.getByRole('navigation', { name: 'Account' })

test('registering logs the customer in; the same email again is refused on the email field (AC7)', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`

  await registerAs(page, 'E2E Shopper', email)
  await expect(page).toHaveURL('/')
  await expect(accountNav(page).getByRole('link', { name: 'E2E Shopper' })).toBeVisible()

  await accountNav(page).getByRole('button', { name: 'Log out' }).click()
  await expect(accountNav(page).getByRole('link', { name: 'Log in' })).toBeVisible()

  await registerAs(page, 'E2E Shopper Again', email.toUpperCase())
  const emailField = page.getByLabel('Email')
  await expect(emailField).toHaveAccessibleDescription('An account with this email already exists.')
  await expect(emailField).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Full name')).toHaveValue('E2E Shopper Again')
  await expect(page).toHaveURL('/register')
})

test('the demo customer logs in and sees their name in the header (AC8)', async ({ page }) => {
  await loginAs(page, 'customer')
  await expect(page).toHaveURL('/')
  await expect(accountNav(page).getByRole('link', { name: 'Demo Customer' })).toBeVisible()

  await accountNav(page).getByRole('link', { name: 'Demo Customer' }).click()
  await expect(page).toHaveURL('/account')
  await expect(page.getByText('customer@store.local')).toBeVisible()
})

test('a wrong password and an unknown email get the same generic error (AC8)', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('customer@store.local')
  await page.getByLabel('Password').fill('definitely-wrong-1')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.locator('form').getByRole('alert')).toHaveText(GENERIC_LOGIN_ERROR)

  await page.getByLabel('Email').fill(`nobody-${Date.now()}@example.com`)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.locator('form').getByRole('alert')).toHaveText(GENERIC_LOGIN_ERROR)
  await expect(page).toHaveURL('/login')
})

test('the register form checks fields in the browser first', async ({ page }) => {
  await page.goto('/register')
  await page.getByLabel('Phone').fill('20a')
  await page.getByLabel('Password').fill('abcdefgh')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByLabel('Phone')).toHaveAccessibleDescription('Use digits only, with an optional leading +.')
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription('Password must contain at least one digit.')
})
