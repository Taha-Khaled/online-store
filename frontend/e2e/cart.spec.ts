import type { Page } from '@playwright/test'
import { expect, readGuestCart, test } from './fixtures'

// 006 US1 against the 001 seed data (spec AC 1–3). Each test has its own browser context, so its
// own empty localStorage; nothing here changes the database.

async function addToCart(page: Page, slug: string, color: string, size: string, quantity = 1) {
  await page.goto(`/products/${slug}`)
  // Radios are visually hidden behind their labels (chips); click the visible label like a user.
  await page.getByRole('group', { name: /^Color/ }).locator('label', { hasText: color }).click()
  await page.getByRole('group', { name: 'Size' }).locator('label', { hasText: new RegExp(`^${size}$`) }).click()
  for (let i = 1; i < quantity; i++) await page.getByRole('button', { name: 'Increase quantity' }).click()
  await page.getByRole('button', { name: 'Add to cart' }).click()
}

const cartLink = (page: Page) => page.getByRole('banner').getByRole('link', { name: /^Cart/ })

test('a visitor adds Basic Ribbed Top White/S ×2: header 2, cart subtotal 600, shipping at checkout (AC 1)', async ({ page }) => {
  await addToCart(page, 'basic-ribbed-top', 'White', 'S', 2)
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items')

  await cartLink(page).click()
  await expect(page).toHaveURL('/cart')
  await expect(page.getByRole('link', { name: 'Basic Ribbed Top' })).toBeVisible()
  await expect(page.getByText('White / S')).toBeVisible()
  const summary = page.getByRole('region', { name: 'Order summary' })
  await expect(summary.getByText('Subtotal').locator('xpath=following-sibling::dd[1]')).toHaveText(/EGP.600\.00/)
  await expect(summary.getByText('Shipping is added at checkout.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Log in to check out' })).toHaveAttribute('href', '/login?returnUrl=%2Fcheckout')
})

test('the guest cart survives a reload and shows the same count in a second tab (AC 2)', async ({ page, context }) => {
  await addToCart(page, 'basic-ribbed-top', 'White', 'S', 2)
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items')

  await page.reload()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 2 items')

  const secondTab = await context.newPage()
  await secondTab.goto('/')
  await expect(cartLink(secondTab)).toHaveAccessibleName('Cart, 2 items')

  // A change in one tab reaches the other through the browser's storage event.
  await page.goto('/cart')
  await page.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }).click()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 3 items')
  await expect(cartLink(secondTab)).toHaveAccessibleName('Cart, 3 items')
})

test('a visitor adds Classic Cotton T-Shirt Black/M twice: quantity stays 1 with a message (AC 3)', async ({ page }) => {
  await addToCart(page, 'classic-cotton-t-shirt', 'Black', 'M')
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page.getByText('You already have the most you can buy of this item (1).')).toBeVisible()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item')
  expect((await readGuestCart(page)).map((line) => line.quantity)).toEqual([1])
})

test('a visitor removes a line and clears the cart after confirming', async ({ page }) => {
  await addToCart(page, 'basic-ribbed-top', 'White', 'S')
  await addToCart(page, 'classic-cotton-t-shirt', 'Black', 'M')
  await page.goto('/cart')

  await page.getByRole('button', { name: 'Remove Classic Cotton T-Shirt' }).click()
  await expect(page.getByRole('link', { name: 'Classic Cotton T-Shirt' })).toHaveCount(0)
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item')

  await page.getByRole('button', { name: 'Clear cart' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Clear cart' }).click()
  await expect(page.getByText("There's nothing in your cart yet.")).toBeVisible()
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 0 items')
  expect(await readGuestCart(page)).toEqual([])
})
