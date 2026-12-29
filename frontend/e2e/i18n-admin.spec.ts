import type { Page } from '@playwright/test'
import {
  adminApi,
  adminTest as test,
  createProduct,
  expect,
  expectNoEnglishUi,
  isolated,
  openAsAdmin,
  placeOrderAsNewCustomer,
  pngFile,
  uniqueName,
  useArabic,
} from './fixtures'

// 008 US2 (SC-001): the admin's main path in Arabic with no English UI words outside admin-entered
// data. The test product and order are set up first (the product through the English form, the
// order from Node); every category the test creates is deleted afterwards by `catalogCleanup`.

/** Option lists hold catalog data (categories, colors, sizes), which an `<option>` can't wrap in `<bdi>`. */
const expectNoEnglishAdminUi = (page: Page) => expectNoEnglishUi(page, 'option')

async function placeJeansOrder() {
  const admin = await adminApi()
  try {
    const { variantId } = await admin.findVariant('Classic Denim Jeans', 'Blue', 'M')
    return await placeOrderAsNewCustomer([{ variantId, quantity: 1 }])
  } finally {
    await admin.dispose()
  }
}

async function trackCategory(slug: string, track: (id: number) => void) {
  const admin = await adminApi()
  try {
    const category = await admin.categoryBySlug(slug)
    if (category) track(category.id)
  } finally {
    await admin.dispose()
  }
}

test('dashboard, product edit, image upload, category rename and order status change in Arabic (SC-001)', async ({
  page,
  context,
  baseURL,
  catalogCleanup,
}) => {
  const order = await placeJeansOrder()
  await openAsAdmin(page, '/admin/products')
  const productId = await createProduct(page, uniqueName('Arabic'))
  await useArabic(context, baseURL)

  await page.goto('/admin')
  await expectNoEnglishAdminUi(page)

  await page.goto(`/admin/products/${productId}`)
  await expectNoEnglishAdminUi(page)
  const upload = page.getByRole('form', { name: 'ارفع صورة' })
  await upload.getByLabel('ملف الصورة').setInputFiles(pngFile())
  await upload.getByRole('button', { name: 'ارفع الصورة' }).click()
  await expect(page.getByRole('region', { name: 'الصور' }).getByRole('status')).toHaveText('الصورة اترفعت.')
  await expectNoEnglishAdminUi(page)

  const stamp = Date.now()
  const name = `E2E Arabic ${stamp}`
  const renamed = `E2E Renamed ${stamp}`
  await page.goto('/admin/categories')
  await expectNoEnglishAdminUi(page)
  const form = page.getByRole('form', { name: 'قسم جديد' })
  await form.getByLabel('الاسم').fill(name)
  await form.getByRole('button', { name: 'اعمل القسم' }).click()
  await expect(page.getByText(/اتعمل بالرابط/)).toBeVisible()
  await trackCategory(`e2e-arabic-${stamp}`, (id) => catalogCleanup.trackCategory(id))
  await page.getByRole('button', { name: `غير اسم ${name}` }).click()
  const newName = page.getByRole('textbox', { name: `الاسم الجديد لـ ${name}` })
  await newName.fill(renamed)
  await page.getByRole('button', { name: 'احفظ' }).click()
  await expect(page.getByText(`الاسم بقى ${isolated(renamed)}.`)).toBeVisible()
  await expectNoEnglishAdminUi(page)

  await page.goto(`/admin/orders/${order.orderId}`)
  await expectNoEnglishAdminUi(page)
  const actions = page.getByRole('region', { name: 'الإجراءات' })
  await actions.getByRole('button', { name: 'أكد' }).click()
  await expect(actions.getByRole('status')).toHaveText('الطلب بقى اتأكد.')
  await expectNoEnglishAdminUi(page)

  await page.goto('/admin/orders')
  await expectNoEnglishAdminUi(page)
})
