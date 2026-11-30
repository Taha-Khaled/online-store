import { expect, test } from './fixtures'

// US2 against the 001 seed data (spec AC5–AC6).

test('classic-cotton-t-shirt: colors switch images, White has no L, Black/M is limited to 1 (AC5)', async ({ page }) => {
  await page.goto('/products/classic-cotton-t-shirt')
  await expect(page).toHaveTitle('Classic Cotton T-Shirt | Store')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Classic Cotton T-Shirt')

  const colors = page.getByRole('group', { name: /^Color/ })
  const sizes = page.getByRole('group', { name: 'Size' })
  await expect(colors.getByRole('radio')).toHaveCount(3)

  const blackImage = page.getByRole('img', { name: 'Classic Cotton T-Shirt – Black' })
  const blackSrc = await blackImage.getAttribute('src')

  // Radios are visually hidden behind their labels (chips); click the visible label like a user.
  await colors.locator('label', { hasText: 'White' }).click()
  const whiteImage = page.getByRole('img', { name: 'Classic Cotton T-Shirt – White' })
  await expect(whiteImage).toBeVisible()
  expect(await whiteImage.getAttribute('src')).not.toBe(blackSrc)
  await expect(whiteImage).toHaveJSProperty('complete', true)
  expect(await whiteImage.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(sizes.getByRole('radio', { name: /^L\b/ })).toBeDisabled()
  await expect(sizes.getByRole('radio', { name: 'M' })).toBeEnabled()

  await colors.locator('label', { hasText: 'Black' }).click()
  await sizes.locator('label', { hasText: /^M$/ }).click()
  await expect(sizes.getByRole('radio', { name: 'M' })).toBeChecked()
  await expect(page.getByRole('status', { name: 'Quantity' })).toHaveText('1')
  await expect(page.getByRole('button', { name: 'Increase quantity' })).toBeDisabled()
})

test('a well-stocked size allows up to 5', async ({ page }) => {
  await page.goto('/products/classic-cotton-t-shirt')
  await page.getByRole('group', { name: 'Size' }).locator('label', { hasText: /^S$/ }).click()
  const increase = page.getByRole('button', { name: 'Increase quantity' })
  for (let i = 0; i < 4; i++) await increase.click()
  await expect(page.getByRole('status', { name: 'Quantity' })).toHaveText('5')
  await expect(increase).toBeDisabled()
})

test('an unknown product shows the 404 page with a way back (AC6)', async ({ page }) => {
  const response = await page.goto('/products/does-not-exist')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await page.getByRole('link', { name: 'Browse products' }).click()
  await expect(page).toHaveURL('/products')
})

test('a product card opens its product page', async ({ page }) => {
  await page.goto('/products?search=classic%20cotton')
  await page.getByRole('article').getByRole('link').click()
  await expect(page).toHaveURL('/products/classic-cotton-t-shirt')
})
