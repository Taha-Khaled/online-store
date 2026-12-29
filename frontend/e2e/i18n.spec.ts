import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from './fixtures'

// 008 US1 (SC-001): Arabic chosen by the switch or by Accept-Language, remembered in the `locale`
// cookie, shown right to left, and a full purchase in Arabic with no English UI words.

const BRAND = 'Store'

async function expectArabic(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
}

async function useArabic(context: BrowserContext, baseURL: string | undefined) {
  await context.addCookies([{ name: 'locale', value: 'ar', url: baseURL }])
}

/**
 * Latin words left in the header, main and footer once data is removed: data values sit in `<bdi>`
 * (FR-012) and the switch shows English in its own name (`lang="en"`); the brand name is data too.
 */
async function englishUiWords(page: Page): Promise<string[]> {
  const text = await page.evaluate(() =>
    ['header', 'main', 'footer']
      .flatMap((tag) => [...document.querySelectorAll(tag)])
      .map((region) => {
        const copy = region.cloneNode(true) as HTMLElement
        copy.querySelectorAll('bdi, [lang="en"], script, style').forEach((node) => node.remove())
        return copy.textContent ?? ''
      })
      .join(' '),
  )
  return (text.match(/[A-Za-z]{2,}/g) ?? []).filter((word) => word !== BRAND)
}

async function expectNoEnglishUi(page: Page) {
  await expectArabic(page)
  expect(await englishUiWords(page), `English UI words on ${page.url()}`).toEqual([])
}

test('the switch shows Arabic right to left, kept across pages and in a new context with the cookie', async ({ page, browser, baseURL }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await page.getByRole('banner').getByRole('button', { name: 'العربية' }).click()
  await expectArabic(page)
  await expect(page.getByRole('heading', { name: 'لبس وجزم لكل يوم' })).toBeVisible()

  await page.goto('/products')
  await expectArabic(page)
  await expect(page.getByRole('heading', { level: 1, name: 'المنتجات' })).toBeVisible()

  const context = await browser.newContext({ baseURL, storageState: await page.context().storageState() })
  const again = await context.newPage()
  await again.goto('/cart')
  await expectArabic(again)
  await context.close()

  await page.getByRole('banner').getByRole('button', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.getByRole('heading', { level: 1, name: 'Products' })).toBeVisible()
})

test('a browser asking for Arabic gets Arabic with no cookie', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'ar-EG' })
  const page = await context.newPage()
  await page.goto('/')
  await expectArabic(page)
  await context.close()
})

test('a full purchase in Arabic shows no English UI words (SC-001)', async ({ page, context, baseURL }) => {
  await useArabic(context, baseURL)
  await page.goto('/')
  await expectNoEnglishUi(page)

  await page.goto('/register')
  await expectNoEnglishUi(page)
  await page.getByLabel('الاسم بالكامل').fill('E2E Shopper')
  await page.getByLabel('الإيميل').fill(`e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@store.test`)
  await page.getByLabel('رقم الموبايل').fill('+201001234567')
  await page.getByLabel('الباسورد').fill('Passw0rd-e2e')
  await page.getByRole('button', { name: 'اعمل الحساب' }).click()
  await expect(page.getByRole('banner').getByText('E2E Shopper')).toBeVisible()

  await page.goto('/products')
  await expectNoEnglishUi(page)

  await page.goto('/products/basic-ribbed-top')
  await expectNoEnglishUi(page)
  await page.getByRole('group', { name: /^اللون/ }).locator('label', { hasText: 'White' }).click()
  await page.getByRole('group', { name: 'المقاس' }).locator('label', { hasText: /^S$/ }).click()
  await page.getByRole('button', { name: 'ضيف للسلة' }).click()
  await expect(page.getByText(/^اتضاف للسلة\./)).toBeVisible()

  await page.goto('/cart')
  await expectNoEnglishUi(page)

  await page.goto('/checkout')
  await expectNoEnglishUi(page)
  await page.getByLabel('رقم الموبايل').fill('+201001234567')
  await page.getByLabel('المدينة').fill('Cairo')
  await page.getByLabel('العنوان').fill('12 Tahrir Street, Downtown')
  await page.getByRole('button', { name: 'أكد الطلب' }).click()

  await expect(page).toHaveURL(/\/account\/orders\/\d+\?placed=1$/)
  await expect(page.getByRole('status').filter({ hasText: 'شكرًا!' })).toContainText('اتسجل')
  await expectNoEnglishUi(page)

  await page.goto('/account/orders')
  await expectNoEnglishUi(page)
})

test('an error from the API is shown in Arabic', async ({ page, context, baseURL }) => {
  await useArabic(context, baseURL)
  await page.goto('/login')
  await page.getByLabel('الإيميل').fill('customer@store.local')
  await page.getByLabel('الباسورد').fill('Wrong-passw0rd')
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click()
  await expect(page.getByText('الإيميل أو الباسورد غلط.')).toBeVisible()
  await expectNoEnglishUi(page)
})
