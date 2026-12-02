import type { Page } from '@playwright/test'
import { addToCart, expect, loginAs, registerNewCustomer, test } from './fixtures'

// 006 US4 against the real API (spec AC 8, AC 9). Orders are placed by newly registered customers and
// use only Satin Blouse White/M ×1, which no other spec checks (tasks.md T035). The demo customer is
// only read (ORD-0006, Confirmed); none of their orders is changed.

/** Places an order of Satin Blouse White/M ×1 and returns its number from the confirmation. */
async function placeSatinBlouseOrder(page: Page): Promise<string> {
  await addToCart(page, 'satin-blouse', 'White', 'M')
  await page.goto('/checkout')
  await page.getByLabel('Phone').fill('+201001234567')
  await page.getByLabel('City').fill('Giza')
  await page.getByLabel('Address').fill('7 Pyramids Road')
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page).toHaveURL(/\/account\/orders\/\d+\?placed=1$/)
  const heading = await page.getByRole('heading', { level: 1 }).textContent()
  const orderNumber = /ORD-\d+/.exec(heading ?? '')?.[0]
  if (!orderNumber) throw new Error(`No order number in "${heading}"`)
  return orderNumber
}

/** Today in Cairo, as the store writes dates ("3 Dec 2026"). */
function todayInCairo(): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'medium' }).format(new Date())
}

const orderLinks = (page: Page) => page.getByRole('list', { name: 'Orders' }).getByRole('link')

test('a customer sees their orders newest first with Cairo-time dates, and opens one (AC 8)', async ({ page }) => {
  await registerNewCustomer(page)
  const first = await placeSatinBlouseOrder(page)
  const second = await placeSatinBlouseOrder(page)

  await page.goto('/account')
  await page.getByRole('link', { name: 'My orders' }).click()
  await expect(page).toHaveURL('/account/orders')
  await expect(orderLinks(page)).toHaveText([second, first])
  const rows = page.getByRole('list', { name: 'Orders' }).getByRole('listitem')
  await expect(rows.first()).toContainText(todayInCairo())
  await expect(rows.first()).toContainText('Pending')
  await expect(rows.first()).toContainText('1 item')
  await expect(rows.first()).toContainText(/EGP.700\.00/)

  await orderLinks(page).filter({ hasText: first }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Order ${first}`)
  await expect(page.getByRole('region', { name: 'Items' })).toContainText('Satin Blouse')
  await expect(page.getByRole('region', { name: 'Shipping to' })).toContainText('7 Pyramids Road')
})

test('a customer cancels a Pending order: it shows Cancelled and the button is gone (AC 9)', async ({ page }) => {
  await registerNewCustomer(page)
  const orderNumber = await placeSatinBlouseOrder(page)

  await page.getByRole('button', { name: 'Cancel order' }).click()
  const dialog = page.getByRole('alertdialog', { name: `Cancel order ${orderNumber}?` })
  await dialog.getByRole('button', { name: 'Cancel order' }).click()

  await expect(page.getByRole('heading', { level: 1 }).locator('xpath=following-sibling::*[1]')).toHaveText('Cancelled')
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)

  await page.goto('/account/orders')
  await expect(page.getByRole('list', { name: 'Orders' }).getByRole('listitem').first()).toContainText('Cancelled')
})

test('a Confirmed order offers no cancel button (AC 9)', async ({ page }) => {
  await loginAs(page, 'customer')
  // Let the login finish before navigating, or the navigation cancels it.
  await expect(page).toHaveURL('/')
  await page.goto('/account/orders')
  await orderLinks(page).filter({ hasText: 'ORD-0006' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Order ORD-0006')
  await expect(page.getByRole('heading', { level: 1 }).locator('xpath=following-sibling::*[1]')).toHaveText('Confirmed')
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
})

test("another customer's order shows the 404 page (FR-030)", async ({ page }) => {
  await loginAs(page, 'customer')
  // Let the login finish before navigating, or the navigation cancels it.
  await expect(page).toHaveURL('/')
  await page.goto('/account/orders')
  const href = await orderLinks(page).filter({ hasText: 'ORD-0006' }).getAttribute('href')
  await page.getByRole('navigation', { name: 'Account' }).getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Log in' })).toBeVisible()

  await registerNewCustomer(page)
  const response = await page.goto(href ?? '/account/orders/1')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
