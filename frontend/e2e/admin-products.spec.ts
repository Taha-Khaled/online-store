import type { Page } from '@playwright/test'
import { adminApi, adminTest as test, expect, loginAs, placeOrderAsNewCustomer, uniqueName } from './fixtures'

// 007 US2 against the real API (spec AC 3, AC 4 first half, AC 6, AC 7). Test products go only into
// the seeded Men → T-Shirts and stay inactive; AC 6 restores the seeded stock it changes.

async function openAsAdmin(page: Page, path: string) {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')
  await page.goto(path)
}

async function fillProduct(page: Page, name: string, slug = '') {
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Slug (optional)').fill(slug)
  await page.getByLabel('Description').fill('Made by an end-to-end test.')
  await page.getByLabel('Price (EGP)').fill('199.99')
  await page.getByLabel('Category').selectOption({ label: 'T-Shirts' })
}

/** Creates an inactive test product through the form; returns its id from the edit page's address. */
async function createProduct(page: Page, name: string): Promise<number> {
  await page.goto('/admin/products/new')
  await fillProduct(page, name)
  await page.getByRole('button', { name: 'Create product' }).click()
  await expect(page).toHaveURL(/\/admin\/products\/\d+$/)
  return Number(new URL(page.url()).pathname.split('/').at(-1))
}

const productRows = (page: Page) => page.getByRole('table', { name: 'Products' }).locator('tbody tr')

test('the list shows active and inactive products, finds a SKU and filters low stock (AC 3)', async ({ page }) => {
  await openAsAdmin(page, '/admin')
  const name = uniqueName('List Tee')
  await createProduct(page, name)

  await page.goto('/admin/products')
  await expect(productRows(page).filter({ hasText: name })).toContainText('Inactive')
  await expect(productRows(page).filter({ hasText: 'Active' }).filter({ hasNotText: 'Inactive' }).first()).toBeVisible()

  const filters = page.getByRole('form', { name: 'Filter products' })
  await filters.getByLabel('Search').fill('MTS-001-BLK-M')
  await filters.getByRole('button', { name: 'Apply' }).click()
  await expect(page).toHaveURL(/search=MTS-001-BLK-M/)
  await expect(productRows(page)).toHaveCount(1)
  await expect(productRows(page).first().getByRole('link')).toHaveText('Classic Cotton T-Shirt')

  await page.goto('/admin/products')
  await filters.getByLabel('Stock').selectOption({ label: 'Low stock' })
  await filters.getByRole('button', { name: 'Apply' }).click()
  await expect(page).toHaveURL(/lowStock=true/)
  const rows = productRows(page)
  await expect(rows.first()).toBeVisible()
  for (const row of await rows.all()) await expect(row).toContainText('Low stock')
})

test('a new product starts inactive and cannot be activated without variants and images (AC 4)', async ({ page }) => {
  await openAsAdmin(page, '/admin')
  const name = uniqueName('New Tee')
  await createProduct(page, name)

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  const status = page.getByRole('region', { name: 'Status' })
  await expect(status).toContainText('Inactive')
  await status.getByRole('button', { name: 'Activate' }).click()
  await expect(status.getByRole('alert')).toHaveText(
    'Add at least one variant and one image before activating. It has no variants and no images yet.',
  )
  await expect(status).toContainText('Inactive')
})

test('a slug already used or reserved is shown on the slug field and nothing is created', async ({ page }) => {
  await openAsAdmin(page, '/admin/products/new')
  const slug = page.getByLabel('Slug (optional)')

  await fillProduct(page, uniqueName('Slug Tee'), 'classic-cotton-t-shirt')
  await page.getByRole('button', { name: 'Create product' }).click()
  await expect(slug).toHaveAccessibleDescription('This slug is already used by another product.')
  await expect(page).toHaveURL('/admin/products/new')

  await slug.fill('filters')
  await page.getByRole('button', { name: 'Create product' }).click()
  await expect(slug).toHaveAccessibleDescription('This slug is reserved. Choose another one.')
  await expect(page).toHaveURL('/admin/products/new')
})

test('a sale while the admin edits the stock is never overwritten: Keep, then Apply anyway (AC 6)', async ({ page }) => {
  const admin = await adminApi()
  const { productId, variantId } = await admin.findVariant('Slim Fit Chinos', 'Navy', 'L')
  const seeded = await admin.variantStock(productId, variantId)
  try {
    await openAsAdmin(page, `/admin/products/${productId}`)
    const stock = page.getByRole('spinbutton', { name: 'Stock for Navy / L' })
    const save = page.getByRole('form', { name: 'Stock for Navy / L' }).getByRole('button', { name: 'Save' })
    const variants = page.getByRole('region', { name: 'Variants' })
    const conflict = variants.getByRole('alert').filter({ hasText: 'since you opened this page' })

    // 1. The admin reads the stock and types a new number; a customer buys one meanwhile.
    const opened = Number(await stock.inputValue())
    expect(opened).toBe(seeded)
    const wanted = opened + 20
    await stock.fill(String(wanted))
    await placeOrderAsNewCustomer([{ variantId, quantity: 1 }])
    await save.click()
    await expect(conflict).toContainText(`Stock changed to ${opened - 1} since you opened this page.`)
    expect(await admin.variantStock(productId, variantId)).toBe(opened - 1)

    // 2. Keep: the admin's number is dropped and the stock stays as the sale left it.
    await page.getByRole('button', { name: `Keep ${opened - 1}` }).click()
    await expect(conflict).toHaveCount(0)
    await expect(stock).toHaveValue(String(opened - 1))
    expect(await admin.variantStock(productId, variantId)).toBe(opened - 1)

    // 3. Another sale before the next save; this time the admin applies their number on purpose.
    await stock.fill(String(wanted))
    await placeOrderAsNewCustomer([{ variantId, quantity: 1 }])
    await save.click()
    await expect(conflict).toContainText(`Stock changed to ${opened - 2} since you opened this page.`)
    await page.getByRole('button', { name: `Apply ${wanted} anyway` }).click()
    await expect(variants.getByRole('status')).toHaveText(`Stock for Navy / L saved: ${wanted}.`)
    await expect(stock).toHaveValue(String(wanted))
    expect(await admin.variantStock(productId, variantId)).toBe(wanted)
  } finally {
    await admin.setVariantStock(productId, variantId, seeded)
    await admin.dispose()
  }
})

test("an ordered variant can't be deleted; an unused one is removed (AC 7)", async ({ page }) => {
  const admin = await adminApi()
  const { productId } = await admin.findVariant('Classic Cotton T-Shirt', 'Black', 'L')
  await admin.dispose()

  await openAsAdmin(page, `/admin/products/${productId}`)
  const variants = page.getByRole('region', { name: 'Variants' })
  await page.getByRole('button', { name: 'Delete Black / L (MTS-001-BLK-L)' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(variants.getByRole('alert')).toHaveText(
    "This variant has been ordered, so it can't be deleted. Set its stock to 0 instead.",
  )
  await expect(page.getByRole('spinbutton', { name: 'Stock for Black / L' })).toBeVisible()

  await createProduct(page, uniqueName('Variant Tee'))
  const addForm = page.getByRole('form', { name: 'Add a variant' })
  await addForm.getByLabel('Color').selectOption({ label: 'Black' })
  await addForm.getByLabel('Size').selectOption({ label: 'M' })
  await addForm.getByLabel('Starting stock').fill('10')
  await addForm.getByRole('button', { name: 'Add variant' }).click()
  await expect(variants.getByRole('status')).toHaveText('Black / M added.')
  await expect(page.getByRole('spinbutton', { name: 'Stock for Black / M' })).toHaveValue('10')

  await page.getByRole('button', { name: /^Delete Black \/ M \(/ }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(variants.getByRole('status')).toHaveText(/^Black \/ M \(.+\) deleted\.$/)
  await expect(page.getByRole('spinbutton', { name: 'Stock for Black / M' })).toHaveCount(0)
  await expect(page.getByText('No variants yet. Add one below.')).toBeVisible()
})
