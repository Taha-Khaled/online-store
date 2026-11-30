// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addCartItem, clearCart, getCart, mergeCart, removeCartItem, updateCartItem } from '@/lib/api/cart'
import { isApiError } from '@/lib/api/errors'
import { cartItem, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M, TSHIRT_WHITE_L } from '../../fixtures/cart'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { callCount } from '../../msw/handlers'
import { server } from '../../msw/server'
import { serverCart, setServerCart } from '../../msw/shopping'

let jar: CookieJar

vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'

beforeEach(() => {
  jar = createCookieJar({ store_at: 'access-1' })
})

async function apiCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    if (isApiError(error)) return error.code
    throw error
  }
  throw new Error('expected the call to fail')
}

describe('cart API', () => {
  it('reads the cart with the session token', async () => {
    let authorization: string | null = null
    server.use(
      http.get(`${API}/api/cart`, ({ request }) => {
        authorization = request.headers.get('authorization')
        return HttpResponse.json({ items: [], itemCount: 0, subtotal: 0, shippingFee: 0, total: 0, canCheckout: false })
      }),
    )
    await expect(getCart()).resolves.toMatchObject({ itemCount: 0, canCheckout: false })
    expect(authorization).toBe('Bearer access-1')
  })

  it('adds an item and returns the updated cart (AC 1: 600 + 50)', async () => {
    const cart = await addCartItem({ variantId: RIBBED_TOP_WHITE_S, quantity: 2 })
    expect(cart).toMatchObject({ itemCount: 1, subtotal: 600, shippingFee: 50, total: 650, canCheckout: true })
    expect(callCount('POST /api/cart/items')).toBe(1)
  })

  it('throws the API error code with its details', async () => {
    try {
      await addCartItem({ variantId: TSHIRT_BLACK_M, quantity: 2 })
      expect.unreachable()
    } catch (error) {
      expect(isApiError(error) && error.code).toBe('insufficientStock')
      expect(isApiError(error) && error.details).toEqual({ variantId: TSHIRT_BLACK_M, maxQuantity: 1 })
    }
  })

  it('updates the quantity of a line with PUT', async () => {
    const line = cartItem(RIBBED_TOP_WHITE_S, 1)
    setServerCart([line])
    const cart = await updateCartItem(line.itemId, 3)
    expect(cart.items[0]).toMatchObject({ itemId: line.itemId, quantity: 3, lineTotal: 900 })
  })

  it('removes a line and reports unknown lines', async () => {
    const line = cartItem(RIBBED_TOP_WHITE_S, 1)
    setServerCart([line])
    await expect(removeCartItem(line.itemId)).resolves.toMatchObject({ items: [] })
    await expect(apiCode(removeCartItem(line.itemId))).resolves.toBe('cartItemNotFound')
  })

  it('clears the cart (204)', async () => {
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 1)])
    await expect(clearCart()).resolves.toBeUndefined()
    expect(serverCart()).toEqual([])
  })

  it('merges with the token it is given, not the session cookie', async () => {
    let authorization: string | null = null
    let body: unknown
    server.use(
      http.post(`${API}/api/cart/merge`, async ({ request }) => {
        authorization = request.headers.get('authorization')
        body = await request.json()
        return HttpResponse.json({ cart: { items: [] }, adjustments: [] })
      }),
    )
    await mergeCart([{ variantId: RIBBED_TOP_WHITE_S, quantity: 2 }], 'fresh-token')
    expect(authorization).toBe('Bearer fresh-token')
    expect(body).toEqual({ items: [{ variantId: RIBBED_TOP_WHITE_S, quantity: 2 }] })
  })

  it('returns the merged cart and the adjustments', async () => {
    const result = await mergeCart(
      [
        { variantId: TSHIRT_BLACK_M, quantity: 1 },
        { variantId: TSHIRT_WHITE_L, quantity: 1 },
        { variantId: 99_999, quantity: 1 },
      ],
      'fresh-token',
    )
    expect(result.cart.items.map((i) => i.variantId)).toEqual([TSHIRT_BLACK_M])
    expect(result.adjustments.map((a) => a.reason)).toEqual(['outOfStock', 'variantNotFound'])
  })
})
