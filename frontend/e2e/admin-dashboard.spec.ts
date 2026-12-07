import type { Page } from '@playwright/test'
import { adminApi, adminTest as test, expect, loginAs, submitLogin } from './fixtures'

// 007 US1 against the real API (spec AC 1, AC 2, AC 11). Nothing here changes data.

const CAIRO = 'Africa/Cairo'

/** Today in Cairo, `YYYY-MM-DD`. */
function cairoToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CAIRO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + days * 86_400_000).toISOString().slice(0, 10)
}

/** The UTC instant a Cairo day starts (the app's rule; Playwright does not load the app's modules). */
function cairoDayStartUtc(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const asUtc = Date.UTC(y, m - 1, d)
  const offset = (instant: number) => {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: CAIRO, timeZoneName: 'longOffset' })
      .formatToParts(new Date(instant))
      .find((p) => p.type === 'timeZoneName')!.value
    const [, hours, minutes] = /GMT\+(\d{2}):(\d{2})/.exec(name)!
    return (Number(hours) * 60 + Number(minutes)) * 60_000
  }
  return new Date(asUtc - offset(asUtc - offset(asUtc))).toISOString()
}

const money = (text: string | null) => Number((text ?? '').replace(/[^\d.]/g, ''))

async function openAsAdmin(page: Page, path: string) {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')
  await page.goto(path)
}

test('the admin lands on the dashboard and its figures match the API for the same range (AC 1, AC 11)', async ({ page }) => {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()

  const to = cairoToday()
  const from = addDays(to, -364)
  await page.goto(`/admin?from=${from}&to=${to}`)
  const figures = page.getByRole('region', { name: 'Figures' })
  const revenueText = await figures.getByText('Revenue', { exact: true }).locator('xpath=following-sibling::dd[1]').textContent()
  const ordersText = await figures.getByText('Orders', { exact: true }).locator('xpath=following-sibling::dd[1]').textContent()

  const admin = await adminApi()
  const api = await admin.dashboard(cairoDayStartUtc(from), cairoDayStartUtc(addDays(to, 1)))
  await admin.dispose()

  expect(revenueText).toMatch(/^EGP\s[\d,]+\.\d{2}$/)
  expect(money(revenueText)).toBe(api.totalRevenue)
  expect(Number(ordersText)).toBe(api.totalOrders)
  for (const [key, label] of [
    ['pending', 'Pending'],
    ['confirmed', 'Confirmed'],
    ['shipped', 'Shipped'],
    ['delivered', 'Delivered'],
    ['cancelled', 'Cancelled'],
  ] as const) {
    const count = api.ordersByStatus[key]
    await expect(figures.getByRole('link', { name: `${label}: ${count} ${count === 1 ? 'order' : 'orders'}` })).toHaveAttribute(
      'href',
      `/admin/orders?status=${label}`,
    )
  }
})

test('changing the range updates the address; a reversed range is explained and not requested', async ({ page }) => {
  await openAsAdmin(page, '/admin')
  const today = cairoToday()
  const weekAgo = addDays(today, -6)

  await page.getByLabel('From', { exact: true }).fill(weekAgo)
  await page.getByLabel('To', { exact: true }).fill(today)
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page).toHaveURL(`/admin?from=${weekAgo}&to=${today}`)
  await expect(page.getByRole('region', { name: 'Figures' })).toBeVisible()

  await page.getByLabel('From', { exact: true }).fill(today)
  await page.getByLabel('To', { exact: true }).fill(weekAgo)
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page.getByLabel('From', { exact: true })).toHaveAccessibleDescription('The start date must be on or before the end date.')
  await expect(page).toHaveURL(`/admin?from=${weekAgo}&to=${today}`)
})

test('a low-stock variant links to the product list showing only its product', async ({ page }) => {
  await openAsAdmin(page, '/admin')
  const lowStock = page.getByRole('region', { name: 'Low stock' })
  // Seeded low stock includes Classic Cotton T-Shirt Black/M (stock 1).
  await lowStock.getByRole('link', { name: /Classic Cotton T-Shirt.*Black \/ M/ }).click()
  await expect(page).toHaveURL('/admin/products?search=MTS-001-BLK-M')
  const rows = page.getByRole('table', { name: 'Products' }).locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows.first().getByRole('link')).toHaveText('Classic Cotton T-Shirt')
  await expect(rows.first()).toContainText('Low stock')
})

test('a customer opening an admin page sees "not allowed" (AC 2)', async ({ page }) => {
  await loginAs(page, 'customer')
  await expect(page).toHaveURL('/')
  const response = await page.goto('/admin/products')
  expect(response?.status()).toBe(403)
  await expect(page.getByRole('heading', { name: 'Not allowed' })).toBeVisible()
})

test('a visitor opening an admin page is sent to login and back to it (AC 2)', async ({ page }) => {
  await page.goto('/admin/orders')
  await expect(page).toHaveURL('/login?returnUrl=%2Fadmin%2Forders')
  await submitLogin(page, 'admin')
  await expect(page).toHaveURL('/admin/orders')
})
