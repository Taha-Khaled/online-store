import type { Page } from '@playwright/test'
import { API_ORIGIN, expect, test } from './fixtures'

// US1 against the 001 seed data (spec AC1–AC4, empty results, phone layout).

async function expectImagesLoaded(page: Page, count: number) {
  const images = page.getByRole('region', { name: 'Featured products' }).getByRole('img')
  await expect(images).toHaveCount(count)
  for (const image of await images.all()) {
    await expect(image).toHaveJSProperty('complete', true)
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  }
}

test('home shows the 6 featured products with images and EGP prices (AC1)', async ({ page }) => {
  await page.goto('/')
  const featured = page.getByRole('region', { name: 'Featured products' })
  await expect(featured.getByRole('article')).toHaveCount(6)
  await expect(featured.getByText(/^EGP\s[\d,]+\.\d{2}$/)).toHaveCount(6)
  await expectImagesLoaded(page, 6)
})

test('the product list has 18 products, 12 per page, and keeps sort and filters in the URL (AC2)', async ({ page }) => {
  await page.goto('/products')
  await expect(page.getByRole('status')).toHaveText('18 products')
  await expect(page.getByRole('article')).toHaveCount(12)

  await page.getByRole('link', { name: 'Next page' }).click()
  await expect(page).toHaveURL('/products?page=2')
  await expect(page.getByRole('article')).toHaveCount(6)

  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('priceAsc')
  await expect(page).toHaveURL('/products?sort=priceAsc')
  const sidebar = page.getByRole('complementary', { name: 'Filters' })
  await sidebar.getByRole('checkbox', { name: 'Black' }).check()
  await expect(page).toHaveURL('/products?color=Black&sort=priceAsc')

  const count = await page.getByRole('status').textContent()
  const firstProduct = await page.getByRole('article').first().getByRole('heading').textContent()
  await page.reload()
  await expect(page).toHaveURL('/products?color=Black&sort=priceAsc')
  await expect(page.getByRole('status')).toHaveText(count ?? '')
  await expect(page.getByRole('article').first().getByRole('heading')).toHaveText(firstProduct ?? '')
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('priceAsc')
  await expect(sidebar.getByRole('checkbox', { name: 'Black' })).toBeChecked()
})

test('searching "shoes" with size 42 shows 5 products, the same as the API (AC3)', async ({ page, request }) => {
  const api = await request.get(`${API_ORIGIN}/api/products?search=shoes&size=42`)
  const { totalCount } = (await api.json()) as { totalCount: number }
  expect(totalCount).toBe(5)

  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Search products' }).fill('shoes')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page).toHaveURL('/products?search=shoes')
  // Size checkboxes are visually hidden behind their labels (chips); click the visible label.
  const sidebar = page.getByRole('complementary', { name: 'Filters' })
  await sidebar.locator('label', { hasText: /^42$/ }).click()
  await expect(sidebar.getByRole('checkbox', { name: '42' })).toBeChecked()
  await expect(page).toHaveURL('/products?search=shoes&size=42')
  await expect(page.getByRole('status')).toHaveText(`${totalCount} products`)
  await expect(page.getByRole('article')).toHaveCount(totalCount)
})

test('the category menu shows Men, Women and Shoes with children; Shoes has 6 products (AC4)', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Categories' }).click()
  const menu = page.getByRole('navigation', { name: 'Categories' })
  await expect(menu.getByRole('link')).toHaveText([
    'Men', 'T-Shirts', 'Shirts', 'Pants',
    'Women', 'Dresses', 'Tops', 'Pants',
    'Shoes', 'Sneakers', 'Formal', 'Sandals',
  ])
  await menu.getByRole('link', { name: 'Shoes', exact: true }).click()
  await expect(page).toHaveURL('/products?category=shoes')
  await expect(page.getByRole('status')).toHaveText('6 products')
  await expect(menu).toBeHidden()
})

test('a search with no matches shows a clear message', async ({ page }) => {
  await page.goto('/products?search=no-such-product-anywhere')
  await expect(page.getByRole('heading', { name: 'No products found' })).toBeVisible()
  await page.getByRole('link', { name: 'Clear filters' }).click()
  await expect(page).toHaveURL('/products')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('filters open in a drawer and the list does not scroll sideways', async ({ page }) => {
    await page.goto('/products')
    await expect(page.getByRole('complementary', { name: 'Filters' })).toBeHidden()
    await page.getByRole('button', { name: 'Filters' }).click()
    const drawer = page.getByRole('dialog', { name: 'Filters' })
    await expect(drawer.getByRole('group', { name: 'Sizes' })).toBeVisible()
    await drawer.getByRole('button', { name: 'Close' }).click()
    await expect(drawer).toBeHidden()

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
