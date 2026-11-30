import { test as base, expect, type Page } from '@playwright/test'

export const API_ORIGIN = 'http://localhost:5103'

type Role = 'customer' | 'admin'

const ACCOUNTS: Record<Role, { email: string; passwordEnv: string }> = {
  customer: { email: 'customer@store.local', passwordEnv: 'E2E_CUSTOMER_PASSWORD' },
  admin: { email: 'admin@store.local', passwordEnv: 'E2E_ADMIN_PASSWORD' },
}

/**
 * Every test records the browser's requests and fails if any went to the API's origin
 * (spec AC14: the browser talks only to the store; images are served through /_next/image).
 */
export const test = base.extend<{ apiRequestGuard: string[] }>({
  apiRequestGuard: [
    async ({ context }, use) => {
      const apiRequests: string[] = []
      context.on('request', (request) => {
        if (new URL(request.url()).origin === API_ORIGIN) apiRequests.push(request.url())
      })
      await use(apiRequests)
      expect(apiRequests, 'browser requests to the API origin').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Fills and submits the login form on the current page (keeps any returnUrl in its address). */
export async function submitLogin(page: Page, role: Role) {
  const account = ACCOUNTS[role]
  const password = process.env[account.passwordEnv]
  if (!password) throw new Error(`${account.passwordEnv} is not set.`)
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}

export async function loginAs(page: Page, role: Role) {
  await page.goto('/login')
  await submitLogin(page, role)
}
