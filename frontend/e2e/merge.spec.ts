import type { Page } from '@playwright/test'
import {
  addToCart,
  adminApi,
  cartLink,
  type Credentials,
  expect,
  GUEST_CART_KEY,
  readGuestCart,
  registerNewCustomer,
  submitCredentials,
  test,
} from './fixtures'

// 006 US2 against the real API (spec AC 4, AC 12; US2-2, US2-3, US2-5). Every test uses a newly
// registered customer. Cart actions never change stock, so nothing here affects other specs.

async function logOut(page: Page) {
  await page.getByRole('navigation', { name: 'Account' }).getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Log in' })).toBeVisible()
}

async function logIn(page: Page, credentials: Credentials) {
  await page.goto('/login')
  await submitCredentials(page, credentials)
}

/** A customer who exists but is logged out, so the next cart is a guest cart. */
async function registeredThenLoggedOut(page: Page): Promise<Credentials> {
  const credentials = await registerNewCustomer(page)
  await logOut(page)
  return credentials
}

const summaryValue = (page: Page, term: string) =>
  page.getByRole('region', { name: 'Order summary' }).getByText(term, { exact: true }).locator('xpath=following-sibling::dd[1]')

test('a visitor with a guest cart logs in: the lines move to the server cart and leave the browser (AC 4)', async ({ page }) => {
  const credentials = await registeredThenLoggedOut(page)
  await addToCart(page, 'basic-ribbed-top', 'White', 'S', 2)
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items')

  await logIn(page, credentials)
  await expect(page).toHaveURL('/')
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items')
  await expect.poll(() => readGuestCart(page)).toEqual([])

  await cartLink(page).click()
  await expect(page.getByRole('link', { name: 'Basic Ribbed Top' })).toBeVisible()
  await expect(summaryValue(page, 'Total')).toHaveText(/EGP.650\.00/)

  // AC 12: no token is readable by scripts, and the merge cookie is gone once it was used.
  const cookies = await page.evaluate(() => document.cookie)
  expect(cookies).not.toMatch(/store_(at|rt|user|merge_result)=/)
})

test('registering with a guest cart merges it into the new account (US2-2)', async ({ page }) => {
  await addToCart(page, 'basic-ribbed-top', 'White', 'S', 2)
  await registerNewCustomer(page)
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items')
  await expect.poll(() => readGuestCart(page)).toEqual([])
})

test('a line that cannot be merged is reported after landing and is not in the server cart (US2-3)', async ({ page }) => {
  const credentials = await registeredThenLoggedOut(page)
  const admin = await adminApi()
  const whiteL = await admin.findVariant('Classic Cotton T-Shirt', 'White', 'L')
  await admin.dispose()

  // White/L is out of stock, so its size cannot be chosen in the UI: write the guest line directly.
  await addToCart(page, 'basic-ribbed-top', 'White', 'S')
  await page.evaluate(
    ([key, variantId]) => {
      const stored = JSON.parse(localStorage.getItem(key as string) ?? '{"lines":[]}')
      stored.lines.push({ variantId, slug: 'classic-cotton-t-shirt', quantity: 1 })
      localStorage.setItem(key as string, JSON.stringify(stored))
    },
    [GUEST_CART_KEY, whiteL.variantId] as const,
  )

  await logIn(page, credentials)
  const notice = page.getByRole('status').filter({ hasText: 'Some items from your cart changed:' })
  await expect(notice).toContainText('Classic Cotton T-Shirt — out of stock')
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item')

  await page.goto('/cart')
  await expect(notice).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Basic Ribbed Top' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Classic Cotton T-Shirt' })).toHaveCount(0)
})

test('a customer adds to and edits the server cart (US2-5, US2-6)', async ({ page }) => {
  await registerNewCustomer(page)
  await addToCart(page, 'basic-ribbed-top', 'White', 'S')
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item')
  expect(await readGuestCart(page)).toEqual([])

  await page.goto('/cart')
  await page.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }).click()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items')
  await expect(summaryValue(page, 'Subtotal')).toHaveText(/EGP.600\.00/)
  await expect(summaryValue(page, 'Shipping')).toHaveText(/EGP.50\.00/)
  await expect(summaryValue(page, 'Total')).toHaveText(/EGP.650\.00/)
  await expect(page.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout')

  await page.getByRole('button', { name: 'Remove Basic Ribbed Top' }).click()
  await expect(page.getByText("There's nothing in your cart yet.")).toBeVisible()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 0 items')
})

test('a customer is told when the server refuses an addition (FR-006)', async ({ page }) => {
  await registerNewCustomer(page)
  await addToCart(page, 'classic-cotton-t-shirt', 'Black', 'M')
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page.getByText('Only 1 available in total.')).toBeVisible()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item')
})
