// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { resolveGuestCartAction } from '@/lib/cart/guest-actions'
import { PLACEHOLDER_IMAGE } from '@/lib/images'
import { RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M, TSHIRT_WHITE_L } from '../../fixtures/cart'
import { createCookieJar } from '../../helpers/cookie-jar'
import { callCount } from '../../msw/handlers'
import { server } from '../../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

const API = 'http://api.test'
const TOP = 'basic-ribbed-top'
const TEE = 'classic-cotton-t-shirt'

async function resolve(input: unknown) {
  const result = await resolveGuestCartAction(input)
  if (!result.ok) throw new Error('expected the cart to resolve')
  return result.cart
}

describe('resolveGuestCartAction', () => {
  it('resolves Basic Ribbed Top White/S ×2 to current details and a subtotal of 600 (AC 1)', async () => {
    const cart = await resolve([{ variantId: RIBBED_TOP_WHITE_S, slug: TOP, quantity: 2 }])
    expect(cart).toEqual({
      lines: [
        {
          key: `variant-${RIBBED_TOP_WHITE_S}`,
          itemId: null,
          variantId: RIBBED_TOP_WHITE_S,
          slug: TOP,
          productName: 'Basic Ribbed Top',
          colorName: 'White',
          sizeName: 'S',
          unitPrice: 300,
          lineTotal: 600,
          imageSrc: `${API}/images/products/basic-ribbed-top-white.jpg`,
          quantity: 2,
          maxQuantity: 5,
          status: 'available',
        },
      ],
      unitCount: 2,
      subtotal: 600,
      shipping: null,
    })
  })

  it('marks an unknown or inactive product as unavailable with no details', async () => {
    const cart = await resolve([{ variantId: 5, slug: 'no-such-product', quantity: 1 }])
    expect(cart.lines[0]).toMatchObject({
      status: 'unavailable',
      productName: null,
      slug: null,
      unitPrice: null,
      lineTotal: null,
      imageSrc: PLACEHOLDER_IMAGE,
      maxQuantity: 0,
    })
    expect(cart.subtotal).toBe(0)
  })

  it('marks a variant that is not in the product as unavailable, keeping the product name', async () => {
    const cart = await resolve([{ variantId: TSHIRT_BLACK_M, slug: TOP, quantity: 1 }])
    expect(cart.lines[0]).toMatchObject({ status: 'unavailable', productName: 'Basic Ribbed Top', slug: TOP, colorName: null })
  })

  it('marks a sold-out variant as out of stock', async () => {
    const cart = await resolve([{ variantId: TSHIRT_WHITE_L, slug: TEE, quantity: 1 }])
    expect(cart.lines[0]).toMatchObject({ status: 'outOfStock', maxQuantity: 0, colorName: 'White', sizeName: 'L' })
  })

  it('keeps an over-limit quantity, marks it reduced and leaves it out of the subtotal', async () => {
    const cart = await resolve([
      { variantId: TSHIRT_BLACK_M, slug: TEE, quantity: 3 },
      { variantId: RIBBED_TOP_WHITE_S, slug: TOP, quantity: 1 },
    ])
    expect(cart.lines[0]).toMatchObject({ status: 'quantityReduced', quantity: 3, maxQuantity: 1, lineTotal: 1050 })
    expect(cart.subtotal).toBe(300)
    expect(cart.unitCount).toBe(4)
  })

  it('loads each product once and keeps the order of the lines', async () => {
    const cart = await resolve([
      { variantId: TSHIRT_BLACK_M, slug: TEE, quantity: 1 },
      { variantId: RIBBED_TOP_WHITE_S, slug: TOP, quantity: 1 },
      { variantId: TSHIRT_WHITE_L, slug: TEE, quantity: 1 },
    ])
    expect(callCount('GET /api/products/:slug')).toBe(2)
    expect(cart.lines.map((l) => l.variantId)).toEqual([TSHIRT_BLACK_M, RIBBED_TOP_WHITE_S, TSHIRT_WHITE_L])
  })

  it('uses the first image when the color has no main image, and the placeholder when it has none', async () => {
    server.use(
      http.get(`${API}/api/products/:slug`, () =>
        HttpResponse.json({
          id: 9,
          name: 'Top',
          slug: TOP,
          description: '',
          price: 300,
          category: { name: 'Tops', slug: 'women-tops', parentName: 'Women' },
          colors: [
            { id: 1, name: 'White', hexCode: '#fff', images: [{ url: '/images/a.jpg', isMain: false }] },
            { id: 2, name: 'Black', hexCode: '#000', images: [] },
          ],
          sizes: [{ id: 1, name: 'S' }],
          variants: [
            { id: 1, colorId: 1, sizeId: 1, sku: 'a', inStock: true, maxQuantity: 5 },
            { id: 2, colorId: 2, sizeId: 1, sku: 'b', inStock: true, maxQuantity: 5 },
          ],
        }),
      ),
    )
    const cart = await resolve([
      { variantId: 1, slug: TOP, quantity: 1 },
      { variantId: 2, slug: TOP, quantity: 1 },
    ])
    expect(cart.lines.map((l) => l.imageSrc)).toEqual([`${API}/images/a.jpg`, PLACEHOLDER_IMAGE])
  })

  it('resolves an empty cart without calling the API', async () => {
    await expect(resolve([])).resolves.toEqual({ lines: [], unitCount: 0, subtotal: 0, shipping: null })
    expect(callCount('GET /api/products/:slug')).toBe(0)
  })

  it.each([
    ['31 lines', Array.from({ length: 31 }, (_, i) => ({ variantId: i + 1, slug: TOP, quantity: 1 }))],
    ['a bad slug', [{ variantId: 1, slug: '../admin', quantity: 1 }]],
    ['quantity 6', [{ variantId: 1, slug: TOP, quantity: 6 }]],
    ['a duplicate variant', [{ variantId: 1, slug: TOP, quantity: 1 }, { variantId: 1, slug: TOP, quantity: 2 }]],
    ['not a list', { lines: [] }],
  ])('refuses %s without calling the API', async (_, input) => {
    await expect(resolveGuestCartAction(input)).resolves.toEqual({ ok: false })
    expect(callCount('GET /api/products/:slug')).toBe(0)
  })

  it('fails when a product cannot be loaded', async () => {
    server.use(http.get(`${API}/api/products/:slug`, () => HttpResponse.error()))
    await expect(resolveGuestCartAction([{ variantId: 1, slug: TOP, quantity: 1 }])).resolves.toEqual({ ok: false })
  })

  it("lets Next.js's internal errors through instead of reporting a failed cart", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('dynamic')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(resolveGuestCartAction([{ variantId: 1, slug: TOP, quantity: 1 }])).rejects.toBe(signal)
    fetchSpy.mockRestore()
  })
})
