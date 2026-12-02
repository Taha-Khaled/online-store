import { cartLink, expect, loginAs, test } from './fixtures'

// 006 US5 against the real API (spec AC 10, FR-003): admins have no cart. The unit side is covered by
// the route rules, the header cart slot and the product view tests.

test('an admin sees no cart icon and no add-to-cart action (AC 10)', async ({ page }) => {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')

  await page.goto('/')
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(cartLink(page)).toHaveCount(0)

  await page.goto('/products/classic-cotton-t-shirt')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Classic Cotton T-Shirt')
  await expect(cartLink(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add to cart' })).toHaveCount(0)
})

test('an admin opening /cart or /checkout is sent to /admin (US5-2)', async ({ page }) => {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')

  await page.goto('/cart')
  await expect(page).toHaveURL('/admin')
  await page.goto('/checkout')
  await expect(page).toHaveURL('/admin')
})
