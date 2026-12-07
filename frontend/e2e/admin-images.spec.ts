import type { Page } from '@playwright/test'
import {
  adminApi,
  adminTest as test,
  createProduct,
  expect,
  fakeJpgFile,
  openAsAdmin,
  oversizeImageFile,
  pngFile,
  uniqueName,
} from './fixtures'

// 007 US3 against the real API (spec AC 4 second half, AC 5, AC 8), plus the upload route's own
// refusals. Test products go only into the seeded Men → T-Shirts; every product a test activates is
// tracked by `catalogCleanup`, which deactivates it afterwards, even when the test fails.

type UploadFile = ReturnType<typeof pngFile>

const imagesRegion = (page: Page) => page.getByRole('region', { name: 'Images' })
const imageCards = (page: Page) => imagesRegion(page).getByRole('listitem')

async function addVariant(page: Page, color: string, size: string, stock: string) {
  const form = page.getByRole('form', { name: 'Add a variant' })
  await form.getByLabel('Color').selectOption({ label: color })
  await form.getByLabel('Size').selectOption({ label: size })
  await form.getByLabel('Starting stock').fill(stock)
  await form.getByRole('button', { name: 'Add variant' }).click()
  await expect(page.getByRole('region', { name: 'Variants' }).getByRole('status')).toHaveText(`${color} / ${size} added.`)
}

async function uploadImage(page: Page, file: UploadFile, color?: string) {
  const form = page.getByRole('form', { name: 'Upload an image' })
  await form.getByLabel('Image file').setInputFiles(file)
  if (color) await form.getByLabel('Color').selectOption({ label: color })
  await form.getByRole('button', { name: 'Upload image' }).click()
}

async function uploadAndWait(page: Page, file: UploadFile, cards: number, color?: string) {
  await uploadImage(page, file, color)
  await expect(imagesRegion(page).getByRole('status')).toHaveText('Image uploaded.')
  await expect(imageCards(page)).toHaveCount(cards)
}

async function activate(page: Page) {
  const status = page.getByRole('region', { name: 'Status' })
  await status.getByRole('button', { name: 'Activate' }).click()
  await expect(status.getByRole('button', { name: 'Deactivate' })).toBeVisible()
}

async function deleteImage(page: Page, label: string) {
  await imagesRegion(page).getByRole('button', { name: `Delete ${label}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
}

async function expectImageLoaded(image: ReturnType<Page['getByRole']>) {
  await expect(image).toBeVisible()
  expect(await image.getAttribute('src')).toContain('/_next/image')
  // A lazy card image may still be loading: wait until it has decoded pixels.
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0)
}

async function apiImages(productId: number) {
  const admin = await adminApi()
  try {
    return await admin.product(productId)
  } finally {
    await admin.dispose()
  }
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)

test('with a variant and an uploaded PNG the new product activates and shows in the store (AC 4)', async ({ page, catalogCleanup }) => {
  await openAsAdmin(page, '/admin')
  const name = uniqueName('Image Tee')
  const productId = await createProduct(page, name)

  await addVariant(page, 'Black', 'M', '10')
  await uploadAndWait(page, pngFile(), 1)
  await expect(imageCards(page).first()).toContainText('Main')

  catalogCleanup.trackActivated(productId)
  await activate(page)

  await page.goto(`/products?search=${encodeURIComponent(name)}`)
  await expectImageLoaded(page.getByRole('img', { name: new RegExp(`^${escapeRegExp(name)}`) }).first())
})

test('a text file named .jpg or an image over 5 MB gets a friendly message and adds nothing (AC 5)', async ({ page }) => {
  await openAsAdmin(page, '/admin')
  const productId = await createProduct(page, uniqueName('Bad Upload Tee'))
  const file = page.getByRole('form', { name: 'Upload an image' }).getByLabel('Image file')

  await uploadImage(page, fakeJpgFile())
  await expect(file).toHaveAccessibleDescription('This file is not a JPEG, PNG or WebP image.')

  await uploadImage(page, oversizeImageFile())
  await expect(file).toHaveAccessibleDescription('Use a JPEG, PNG or WebP image of up to 5 MB.')

  await expect(imagesRegion(page).getByText('No images yet. Upload one below.')).toBeVisible()
  await expect(imageCards(page)).toHaveCount(0)
  expect((await apiImages(productId)).images).toEqual([])
})

test('the upload route refuses a wrong Origin and oversized bodies on its own, adding nothing', async ({ page }) => {
  await openAsAdmin(page, '/admin')
  const productId = await createProduct(page, uniqueName('Route Tee'))
  const url = `/admin/products/${productId}/images/upload`
  const ownOrigin = new URL(page.url()).origin
  // Straight to the route with the admin's cookies: the browser's own checks are skipped.
  const post = (file: UploadFile, origin: string) => page.request.post(url, { headers: { origin }, multipart: { file } })

  const wrongOrigin = await post(pngFile(), 'https://evil.example')
  expect(wrongOrigin.status()).toBe(403)
  expect(await wrongOrigin.json()).toEqual({ ok: false, message: 'This upload was refused.' })

  const oversizeImage = await post(oversizeImageFile(), ownOrigin)
  expect(oversizeImage.status()).toBe(400)
  expect(await oversizeImage.json()).toMatchObject({ ok: false, fieldErrors: { file: 'Use a JPEG, PNG or WebP image of up to 5 MB.' } })

  // Above the route's 5 MiB + 64 KiB limit, and above the proxy's 10 MB buffer: refused by its length.
  const hugeBody = await post({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(12 * 1024 * 1024) }, ownOrigin)
  expect(hugeBody.status()).toBe(413)
  expect(await hugeBody.json()).toMatchObject({ ok: false, fieldErrors: { file: 'The file is larger than 5 MB.' } })

  expect((await apiImages(productId)).images).toEqual([])

  // The same request with the store's own Origin and a real image is accepted.
  const accepted = await post(pngFile(), ownOrigin)
  expect(accepted.status()).toBe(200)
  expect(await accepted.json()).toEqual({ ok: true })
  expect((await apiImages(productId)).images).toHaveLength(1)
})

test('make main, display order and delete work; deleting the last image deactivates the product (AC 8)', async ({ page, catalogCleanup }) => {
  await openAsAdmin(page, '/admin')
  const name = uniqueName('Gallery Tee')
  const productId = await createProduct(page, name)
  await addVariant(page, 'Black', 'M', '10')
  await uploadAndWait(page, pngFile('first.png'), 1, 'Black')
  await uploadAndWait(page, pngFile('second.png'), 2, 'Black')
  catalogCleanup.trackActivated(productId)
  await activate(page)

  const [first, second] = (await apiImages(productId)).images.toSorted((a, b) => a.displayOrder - b.displayOrder)
  expect(first.isMain).toBe(true)

  // Make the second image main: the store's product page now opens on it.
  await imagesRegion(page).getByRole('button', { name: 'Make Black image 2 main' }).click()
  await expect(imagesRegion(page).getByRole('status')).toHaveText('Black image 2 is now the main image.')
  const afterMain = await apiImages(productId)
  expect(afterMain.images.find((image) => image.id === second.id)?.isMain).toBe(true)

  const storePage = await page.context().newPage()
  await storePage.goto(`/products/${afterMain.slug}`)
  const mainImage = storePage.getByRole('img', { name: `${name} – Black` })
  await expectImageLoaded(mainImage)
  expect(decodeURIComponent((await mainImage.getAttribute('src')) ?? '')).toContain(second.url)
  await storePage.close()

  // Move the first image to the end of its group.
  const order = imagesRegion(page).getByRole('spinbutton', { name: 'Display order for Black image 1' })
  await order.fill('5')
  await imagesRegion(page).getByRole('form', { name: 'Display order for Black image 1' }).getByRole('button', { name: 'Save' }).click()
  await expect(imagesRegion(page).getByRole('status')).toHaveText('Display order for Black image 1 saved: 5.')
  expect((await apiImages(productId)).images.find((image) => image.id === first.id)?.displayOrder).toBe(5)

  // Delete down to none on the active product.
  await deleteImage(page, 'Black image 1')
  await expect(imagesRegion(page).getByRole('status')).toHaveText('Black image 1 deleted.')
  await expect(imageCards(page)).toHaveCount(1)
  await deleteImage(page, 'Black image 1')
  await expect(imagesRegion(page).getByRole('status')).toHaveText("That was the product's last image, so the product was deactivated.")
  await expect(imagesRegion(page).getByText('No images yet. Upload one below.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Status' }).getByRole('button', { name: 'Activate' })).toBeVisible()
  const end = await apiImages(productId)
  expect(end.isActive).toBe(false)
  expect(end.images).toEqual([])
})
