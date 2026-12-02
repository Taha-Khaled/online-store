import { type Page, request } from '@playwright/test'
import {
  addToCart,
  adminApi,
  API_ORIGIN,
  cartLink,
  type Credentials,
  expect,
  registerNewCustomer,
  submitCredentials,
  test,
} from './fixtures'

// 006 US3 against the real API (spec AC 5, 6, 7, 11). Every test registers a new customer.
// Stock changes only on Basic Ribbed Top White/S (orders) and Linen Summer Shirt Beige/M (AC 7);
// no other spec checks those variants (tasks.md T030).

async function fillShipping(page: Page, phone = '+201001234567') {
  await page.getByLabel('Phone').fill(phone)
  await page.getByLabel('City').fill('Cairo')
  await page.getByLabel('Address').fill('12 Tahrir Street, Downtown')
}

const placeOrder = (page: Page) => page.getByRole('button', { name: 'Place order' })

const summaryValue = (page: Page, term: string) =>
  page.getByRole('region', { name: 'Order summary' }).getByText(term, { exact: true }).locator('xpath=following-sibling::dd[1]')

/** The customer's order count, asked from Node (not the browser) with their own token. */
async function orderCount(credentials: Credentials): Promise<number> {
  const api = await request.newContext({ baseURL: API_ORIGIN })
  const login = await api.post('/api/auth/login', { data: credentials })
  const { accessToken } = (await login.json()) as { accessToken: string }
  const orders = await api.get('/api/orders', { headers: { Authorization: `Bearer ${accessToken}` } })
  const { totalCount } = (await orders.json()) as { totalCount: number }
  await api.dispose()
  return totalCount
}

test('a visitor opening /checkout logs in and lands on /checkout with the merged cart (AC 5)', async ({ page }) => {
  const credentials = await registerNewCustomer(page)
  await page.getByRole('navigation', { name: 'Account' }).getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Log in' })).toBeVisible()
  await addToCart(page, 'basic-ribbed-top', 'White', 'S')

  await page.goto('/checkout')
  await expect(page).toHaveURL('/login?returnUrl=%2Fcheckout')
  await submitCredentials(page, credentials)

  await expect(page).toHaveURL('/checkout')
  await expect(page.getByText('Basic Ribbed Top')).toBeVisible()
  await expect(summaryValue(page, 'Total')).toHaveText(/EGP.350\.00/)
  await expect(page.getByLabel('Full name')).toHaveValue('E2E Shopper')
})

test('a customer checks out Basic Ribbed Top White/S ×2: confirmation after ORD-0008, total 650, empty cart (AC 6)', async ({ page }) => {
  await registerNewCustomer(page)
  await addToCart(page, 'basic-ribbed-top', 'White', 'S', 2)
  await page.goto('/checkout')
  await expect(page.getByText('Payment: cash on delivery. You pay when your order arrives.')).toBeVisible()
  await fillShipping(page)
  await placeOrder(page).click()

  await expect(page).toHaveURL(/\/account\/orders\/\d+\?placed=1$/)
  const thanks = page.getByRole('status').filter({ hasText: 'Thank you!' })
  await expect(thanks).toContainText(/Your order ORD-\d+ has been placed\./)
  const orderNumber = Number(/ORD-(\d+)/.exec((await thanks.textContent()) ?? '')?.[1])
  expect(orderNumber).toBeGreaterThan(8)
  await expect(thanks).toContainText(/EGP.650\.00/)
  await expect(summaryValue(page, 'Total')).toHaveText(/EGP.650\.00/)
  await expect(page.getByRole('region', { name: 'Items' })).toContainText('Basic Ribbed Top')
  await expect(page.getByRole('region', { name: 'Items' })).toContainText('White / S')
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 0 items')

  await page.goto('/cart')
  await expect(page.getByText("There's nothing in your cart yet.")).toBeVisible()
})

test('a line that became unavailable before checkout is listed and no order is created (AC 7)', async ({ page }) => {
  const credentials = await registerNewCustomer(page)
  await addToCart(page, 'linen-summer-shirt', 'Beige', 'M')
  await page.goto('/checkout')
  await fillShipping(page)

  // "Changed directly in the e2e database": through the admin API from Node, not the browser.
  const admin = await adminApi()
  const beigeM = await admin.findVariant('Linen Summer Shirt', 'Beige', 'M')
  await admin.setVariantStock(beigeM.productId, beigeM.variantId, 0)
  await admin.dispose()

  await placeOrder(page).click()
  // Next.js's route announcer is also an alert; pick ours by its text.
  const changed = page.getByRole('alert').filter({ hasText: 'Your order was not placed' })
  await expect(changed).toContainText('Your order was not placed: some items in your cart changed.')
  await expect(changed).toContainText('Linen Summer Shirt (Beige / M) — out of stock')
  await expect(changed.getByRole('link', { name: 'Review your cart' })).toHaveAttribute('href', '/cart')
  await expect(page).toHaveURL('/checkout')
  await expect(page.getByLabel('City')).toHaveValue('Cairo')
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item')
  expect(await orderCount(credentials)).toBe(0)
})

test('a customer with an empty cart opening /checkout is sent to /cart with a message (AC 11)', async ({ page }) => {
  await registerNewCustomer(page)
  await page.goto('/checkout')
  await expect(page).toHaveURL('/cart?notice=empty')
  await expect(page.getByRole('status').filter({ hasText: 'Your cart is empty.' })).toBeVisible()
})

test('invalid shipping details are shown on their fields and nothing is sent (US3-6)', async ({ page }) => {
  const credentials = await registerNewCustomer(page)
  await addToCart(page, 'basic-ribbed-top', 'White', 'S')
  await page.goto('/checkout')
  await fillShipping(page, '0100abc')
  await page.getByLabel('City').fill('')
  await placeOrder(page).click()

  await expect(page.getByLabel('Phone')).toHaveAccessibleDescription('Use digits only, with an optional leading +.')
  await expect(page.getByLabel('City')).toHaveAccessibleDescription('City is required.')
  await expect(page).toHaveURL('/checkout')
  expect(await orderCount(credentials)).toBe(0)
})
