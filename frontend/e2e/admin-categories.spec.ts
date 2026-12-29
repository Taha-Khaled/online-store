import type { Page } from '@playwright/test'
import { adminApi, adminTest as test, expect, isolated, openAsAdmin } from './fixtures'

// 007 US4 against the real API (spec AC 9). The database is fresh every run, so "Hoodies" under Men
// cannot collide. Every category the test creates is tracked by `catalogCleanup` and deleted
// afterwards, even when the test fails; test categories never get products, so they can always go.

const SEEDED_MENU = ['Men', 'T-Shirts', 'Shirts', 'Pants', 'Women', 'Dresses', 'Tops', 'Pants', 'Shoes', 'Sneakers', 'Formal', 'Sandals']
const IN_USE = "This category still has products or subcategories, so it can't be deleted."

const tree = (page: Page) => page.getByRole('region', { name: 'Category tree' })
const treeItem = (page: Page, name: string) => tree(page).getByRole('listitem', { name, exact: true })

async function confirmDelete(page: Page, name: string) {
  await tree(page).getByRole('button', { name: `Delete ${name}`, exact: true }).click()
  await page.getByRole('alertdialog', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete' }).click()
}

/** The links in the store's category menu, from the home page. */
async function storeMenu(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Categories' }).click()
  return page.getByRole('navigation', { name: 'Categories' }).getByRole('link')
}

test('create Hoodies under Men, rename it keeping its slug, refuse to delete Men, then delete it (AC 9)', async ({ page, catalogCleanup }) => {
  await openAsAdmin(page, '/admin/categories')
  const form = page.getByRole('form', { name: 'New category' })

  // Only top-level categories can be parents.
  await expect(form.getByLabel('Parent').getByRole('option')).toHaveText(['None', 'Men', 'Shoes', 'Women'])

  // Create: the preview and the saved slug are both men-hoodies.
  await form.getByLabel('Name').fill('Hoodies')
  await form.getByLabel('Parent').selectOption({ label: 'Men' })
  await expect(form.getByText('Slug: men-hoodies')).toBeVisible()
  await form.getByRole('button', { name: 'Create category' }).click()
  await expect(form.getByRole('status')).toHaveText(`${isolated('Hoodies')} created with the slug ${isolated('men-hoodies')}.`)
  const admin = await adminApi()
  const hoodies = await admin.categoryBySlug('men-hoodies').finally(() => admin.dispose())
  expect(hoodies?.name).toBe('Hoodies')
  catalogCleanup.trackCategory(hoodies!.id)
  await expect(treeItem(page, 'Men').getByRole('listitem', { name: 'Hoodies' })).toContainText('men-hoodies')
  await expect(await storeMenu(page)).toContainText(['Men', 'Hoodies'])

  // Rename: the slug stays.
  await page.goto('/admin/categories')
  await tree(page).getByRole('button', { name: 'Rename Hoodies' }).click()
  const newName = tree(page).getByRole('textbox', { name: 'New name for Hoodies' })
  await expect(newName).toHaveAccessibleDescription('The slug stays men-hoodies.')
  await newName.fill('Hooded Tops')
  await tree(page).getByRole('button', { name: 'Save' }).click()
  await expect(tree(page).getByRole('status')).toHaveText(`Renamed to ${isolated('Hooded Tops')}. The slug stays ${isolated('men-hoodies')}.`)
  await expect(treeItem(page, 'Hooded Tops')).toContainText('men-hoodies')

  // Men still has products and subcategories.
  await confirmDelete(page, 'Men')
  await expect(tree(page).getByRole('alert')).toHaveText(IN_USE)
  await expect(treeItem(page, 'Men')).toBeVisible()

  // The new, unused category is deleted: gone from the tree and from the store's menu.
  await confirmDelete(page, 'Hooded Tops')
  await expect(tree(page).getByRole('status')).toHaveText('Hooded Tops deleted.')
  await expect(treeItem(page, 'Hooded Tops')).toHaveCount(0)
  await expect(await storeMenu(page)).toHaveText(SEEDED_MENU)
})
