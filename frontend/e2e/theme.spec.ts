import type { Browser, Page } from '@playwright/test'
import { expect, test } from './fixtures'

// 008 US3 (SC-004): with no choice the device decides; a choice made with the toggle is kept, and
// the page is already in the right theme when its document is ready (no flash), in both languages.

type Locale = 'en' | 'ar'

const LOADS = 20

const TOGGLE_NAMES: Record<Locale, { toLight: string; toDark: string }> = {
  en: { toLight: 'Switch to light theme', toDark: 'Switch to dark theme' },
  ar: { toLight: 'شغل الوضع الفاتح', toDark: 'شغل الوضع الغامق' },
}

/** A fresh context in a language whose device prefers `colorScheme`; records the theme at DOMContentLoaded. */
async function openPage(browser: Browser, baseURL: string | undefined, locale: Locale, colorScheme: 'light' | 'dark') {
  const context = await browser.newContext({ baseURL, colorScheme })
  await context.addCookies([{ name: 'locale', value: locale, url: baseURL }])
  await context.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.dataset.darkAtReady = String(document.documentElement.classList.contains('dark'))
    })
  })
  return { context, page: await context.newPage() }
}

const html = (page: Page) => page.locator('html')

async function expectThemeOnEveryLoad(page: Page, dark: boolean) {
  for (let load = 1; load <= LOADS; load++) {
    await page.reload()
    await expect(html(page), `load ${load}: theme when the document was ready`).toHaveAttribute('data-dark-at-ready', String(dark))
  }
}

for (const locale of ['en', 'ar'] as const) {
  const names = TOGGLE_NAMES[locale]

  test(`${locale}: a device that prefers dark starts dark; light chosen stays light on every load`, async ({ browser, baseURL }) => {
    const { context, page } = await openPage(browser, baseURL, locale, 'dark')
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('lang', locale)
    await expect(html(page)).toHaveAttribute('data-dark-at-ready', 'true')

    await page.getByRole('banner').getByRole('button', { name: names.toLight }).click()
    await expect(html(page)).not.toHaveClass(/\bdark\b/)
    await expect(page.getByRole('banner').getByRole('button', { name: names.toDark })).toHaveAttribute('aria-pressed', 'false')

    await expectThemeOnEveryLoad(page, false)
    await page.goto('/products')
    await expect(html(page)).toHaveAttribute('data-dark-at-ready', 'false')
    await context.close()
  })

  test(`${locale}: a device that prefers light starts light; dark chosen stays dark on every load`, async ({ browser, baseURL }) => {
    const { context, page } = await openPage(browser, baseURL, locale, 'light')
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('data-dark-at-ready', 'false')

    await page.getByRole('banner').getByRole('button', { name: names.toDark }).click()
    await expect(html(page)).toHaveClass(/\bdark\b/)

    await expectThemeOnEveryLoad(page, true)
    await context.close()
  })
}
