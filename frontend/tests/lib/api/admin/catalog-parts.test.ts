// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCategory, deleteCategory, renameCategory } from '@/lib/api/admin/categories'
import { deleteImage, updateImage, uploadImage } from '@/lib/api/admin/images'
import { getLookups } from '@/lib/api/admin/lookups'
import { addVariant, deleteVariant, updateVariantStock } from '@/lib/api/admin/variants'
import { isApiError } from '@/lib/api/errors'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { adminCategories, adminProducts, sellFromVariant } from '../../../msw/admin'
import { server } from '../../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'

async function failure(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    if (isApiError(error)) return { code: error.code, details: error.details, fieldErrors: error.fieldErrors }
    throw error
  }
  throw new Error('expected the call to fail')
}

function imageForm(type = 'image/png', colorId?: string, isMain?: string) {
  const form = new FormData()
  form.append('file', new File([new Uint8Array([1, 2, 3])], 'a.png', { type }))
  if (colorId) form.append('colorId', colorId)
  if (isMain) form.append('isMain', isMain)
  return form
}

beforeEach(() => {
  jar = createCookieJar({ store_at: 'admin-token' })
})

describe('lookups', () => {
  it('returns colors, sizes in order and the category tree', async () => {
    const lookups = await getLookups()
    expect(lookups.sizes.map((s) => s.name)).toEqual(['XS', 'S', 'M', 'L', 'XL'])
    expect(lookups.categories.map((c) => c.name)).toEqual(['Men', 'Shoes', 'Women'])
    expect(lookups.categories[0].children.map((c) => c.slug)).toEqual(['men-shirts', 'men-t-shirts'])
  })

  it('needs a session token', async () => {
    jar = createCookieJar()
    await expect(failure(getLookups())).resolves.toMatchObject({ code: 'unauthorized' })
  })
})

describe('variants', () => {
  it('adds a variant and refuses a duplicate', async () => {
    await expect(addVariant(1, { colorId: 2, sizeId: 3, stock: 10 })).resolves.toMatchObject({ colorName: 'White', sizeName: 'M', stock: 10 })
    await expect(failure(addVariant(1, { colorId: 2, sizeId: 3, stock: 1 }))).resolves.toMatchObject({ code: 'variantAlreadyExists' })
  })

  it('saves stock with the loaded version and reports a change made meanwhile with the current values', async () => {
    await expect(updateVariantStock(11, 5, 'v1')).resolves.toMatchObject({ stock: 5, version: 'v2' })
    sellFromVariant(11)
    await expect(failure(updateVariantStock(11, 7, 'v2'))).resolves.toMatchObject({
      code: 'stockChanged',
      details: { variantId: 11, stock: 4, version: 'v3' },
    })
  })

  it('deletes an unused variant, refuses an ordered one', async () => {
    await expect(deleteVariant(11)).resolves.toBeUndefined()
    await expect(failure(deleteVariant(12))).resolves.toMatchObject({ code: 'variantInUse' })
  })
})

describe('images', () => {
  it('uploads a multipart image with its color and main flag', async () => {
    let contentType: string | null = null
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/images')) contentType = request.headers.get('content-type')
    })
    await expect(uploadImage(1, imageForm('image/png', '1', 'true'))).resolves.toMatchObject({ colorId: 1, isMain: true })
    server.events.removeAllListeners()
    expect(contentType).toMatch(/^multipart\/form-data; boundary=/)
  })

  it('reports invalidImage and a color the product has no variant in', async () => {
    await expect(failure(uploadImage(1, imageForm('text/plain')))).resolves.toMatchObject({ code: 'invalidImage' })
    await expect(failure(uploadImage(1, imageForm('image/png', '3')))).resolves.toMatchObject({
      code: 'validationFailed',
      fieldErrors: { colorId: 'The product has no variant in this color.' },
    })
  })

  it('updates the main image and order, and deletes images', async () => {
    const second = await uploadImage(1, imageForm('image/png', '1'))
    await expect(updateImage(second.id, { isMain: true, displayOrder: 1 })).resolves.toMatchObject({ isMain: true, displayOrder: 1 })
    await expect(deleteImage(second.id)).resolves.toBeUndefined()
    expect(adminProducts()[0].images.find((i) => i.id === 21)?.isMain).toBe(true)
  })
})

describe('categories', () => {
  it('creates a child with its parent slug, renames it and deletes it', async () => {
    const hoodies = await createCategory('Hoodies', 1)
    expect(hoodies).toMatchObject({ slug: 'men-hoodies', parentId: 1 })
    await expect(renameCategory(hoodies.id, 'Hoodies & Sweatshirts')).resolves.toMatchObject({ slug: 'men-hoodies' })
    await expect(deleteCategory(hoodies.id)).resolves.toBeUndefined()
    expect(adminCategories().some((c) => c.id === hoodies.id)).toBe(false)
  })

  it('refuses a child as parent and a category in use', async () => {
    await expect(failure(createCategory('Deep', 4))).resolves.toMatchObject({ fieldErrors: { parentId: 'Choose a top-level category.' } })
    await expect(failure(deleteCategory(1))).resolves.toMatchObject({ code: 'categoryInUse' })
  })

  it('sends name and parent as JSON', async () => {
    let body: unknown
    server.use(
      http.post(`${API}/api/admin/categories`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 50, name: 'Bags', slug: 'bags', parentId: null }, { status: 201 })
      }),
    )
    await createCategory('Bags', null)
    expect(body).toEqual({ name: 'Bags', parentId: null })
  })
})
