import type { Page } from '@playwright/test'
import { adminApi, expect, isolated, openAsAdmin, placeOrderAsNewCustomer, submitLogin, test } from './fixtures'

// 007 US5 against the real API (spec AC 10, AC 11 dates and money). Orders are placed from Node by
// new customers on Classic Denim Jeans Blue/M, a variant no other spec reads. The network guard is on
// for every page.

const PRODUCT = 'Classic Denim Jeans'

const orderRows = (page: Page) => page.getByRole('table', { name: 'Orders' }).locator('tbody tr')
const actions = (page: Page) => page.getByRole('region', { name: 'Actions' })
const statusBadge = (page: Page) => page.locator('header').filter({ has: page.getByRole('heading', { level: 1 }) })

/** What the page must show for a UTC instant: Cairo time, written independently of the store. */
const cairoTime = (utc: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(utc))
const egp = (amount: number) => new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(amount)

async function placeJeansOrder(quantity: number) {
  const admin = await adminApi()
  try {
    const { productId, variantId } = await admin.findVariant(PRODUCT, 'Blue', 'M')
    const stockBefore = await admin.variantStock(productId, variantId)
    const order = await placeOrderAsNewCustomer([{ variantId, quantity }])
    const details = await admin.order(order.orderId)
    return { ...order, ...details, productId, variantId, stockBefore }
  } finally {
    await admin.dispose()
  }
}

async function expectButtons(page: Page, names: string[]) {
  await expect(actions(page).getByRole('button')).toHaveText(names)
}

test('a visitor opening /admin/orders is sent to login and lands back on the orders page', async ({ page }) => {
  await page.goto('/admin/orders')
  await expect(page).toHaveURL('/login?returnUrl=%2Fadmin%2Forders')
  await submitLogin(page, 'admin')
  await expect(page).toHaveURL('/admin/orders')
  await expect(page.getByRole('heading', { level: 1, name: 'Orders' })).toBeVisible()
  await expect(orderRows(page).first()).toBeVisible()
})

test('a new order is listed first and moves Pending → Confirmed → Shipped → Delivered (AC 10, AC 11)', async ({ page }) => {
  const order = await placeJeansOrder(1)
  await openAsAdmin(page, '/admin/orders')

  // Newest first, with the creation time in Cairo and the total in EGP.
  const first = orderRows(page).first()
  await expect(first.getByRole('link')).toHaveText(order.orderNumber)
  await expect(first).toContainText(cairoTime(order.createdAt))
  await expect(first).toContainText(egp(order.total))
  await expect(first).toContainText('Pending')

  // Filterable by its number and status.
  const filters = page.getByRole('form', { name: 'Filter orders' })
  await filters.getByLabel('Search').fill(order.orderNumber)
  await filters.getByLabel('Status').selectOption('Pending')
  await filters.getByRole('button', { name: 'Apply' }).click()
  await expect(page).toHaveURL(/status=Pending/)
  await expect(orderRows(page)).toHaveCount(1)
  await filters.getByLabel('Status').selectOption('Shipped')
  await filters.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByText('No orders match these filters.')).toBeVisible()

  await page.goto(`/admin/orders/${order.orderId}`)
  await expect(page.getByRole('heading', { level: 1, name: `Order ${order.orderNumber}` })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(cairoTime(order.createdAt))
  await expect(page.getByRole('main')).toContainText(egp(order.total))
  const items = page.getByRole('region', { name: 'Items' })
  await expect(items).toContainText(PRODUCT)
  await expect(items).toContainText('Blue / M')

  await expectButtons(page, ['Confirm', 'Cancel'])
  await actions(page).getByRole('button', { name: 'Confirm' }).click()
  await expect(actions(page).getByRole('status')).toHaveText('The order is now Confirmed.')
  await expect(statusBadge(page)).toContainText('Confirmed')
  await expectButtons(page, ['Ship', 'Cancel'])

  await actions(page).getByRole('button', { name: 'Ship' }).click()
  await expect(statusBadge(page)).toContainText('Shipped')
  await expectButtons(page, ['Deliver'])

  await actions(page).getByRole('button', { name: 'Deliver' }).click()
  await expect(statusBadge(page)).toContainText('Delivered')
  await expectButtons(page, [])
  await expect(actions(page)).toContainText('No further status changes are possible.')

  await page.reload()
  await expect(statusBadge(page)).toContainText('Delivered')
  await expectButtons(page, [])
})

test("cancelling a Confirmed order puts the ordered quantity back in the variant's stock (AC 10)", async ({ page }) => {
  const order = await placeJeansOrder(2)
  const stockField = page.getByRole('spinbutton', { name: 'Stock for Blue / M' })

  await openAsAdmin(page, `/admin/products/${order.productId}`)
  await expect(stockField).toHaveValue(String(order.stockBefore - 2))

  await page.goto(`/admin/orders/${order.orderId}`)
  await actions(page).getByRole('button', { name: 'Confirm' }).click()
  await expectButtons(page, ['Ship', 'Cancel'])

  await actions(page).getByRole('button', { name: 'Cancel' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Cancel this order?' })
  await expect(dialog).toContainText(`Cancel order ${isolated(order.orderNumber)}? The items go back to stock.`)
  await dialog.getByRole('button', { name: 'Cancel order' }).click()
  await expect(statusBadge(page)).toContainText('Cancelled')
  await expectButtons(page, [])

  await page.goto(`/admin/products/${order.productId}`)
  await expect(stockField).toHaveValue(String(order.stockBefore))
})

test('a status changed meanwhile shows a message and the current status with its actions', async ({ page }) => {
  const order = await placeJeansOrder(1)
  await openAsAdmin(page, `/admin/orders/${order.orderId}`)
  await expectButtons(page, ['Confirm', 'Cancel'])

  const admin = await adminApi()
  try {
    await admin.changeOrderStatus(order.orderId, 'Confirmed')
  } finally {
    await admin.dispose()
  }

  await actions(page).getByRole('button', { name: 'Confirm' }).click()
  await expect(actions(page).getByRole('alert')).toHaveText('This order changed since you opened it. Its current status is shown.')
  await expect(statusBadge(page)).toContainText('Confirmed')
  await expectButtons(page, ['Ship', 'Cancel'])
})
