import { expect, test } from './fixtures'

test('the home page responds', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
})
