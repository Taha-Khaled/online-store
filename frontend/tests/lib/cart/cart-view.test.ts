import { describe, expect, it } from 'vitest'
import { EMPTY_GUEST_CART, fromServerCart, unitCount } from '@/lib/cart/cart-view'
import { PLACEHOLDER_IMAGE } from '@/lib/images'
import { cartItem, cartOf, emptyCart, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M } from '../../fixtures/cart'

const IMAGES = 'http://images.test'

describe('fromServerCart', () => {
  it('maps each line with its key, absolute image and status', () => {
    const view = fromServerCart(cartOf([cartItem(RIBBED_TOP_WHITE_S, 2)]), IMAGES)
    expect(view.lines).toEqual([
      {
        key: `item-${RIBBED_TOP_WHITE_S + 10_000}`,
        itemId: RIBBED_TOP_WHITE_S + 10_000,
        variantId: RIBBED_TOP_WHITE_S,
        slug: 'basic-ribbed-top',
        productName: 'Basic Ribbed Top',
        colorName: 'White',
        sizeName: 'S',
        unitPrice: 300,
        lineTotal: 600,
        imageSrc: `${IMAGES}/images/products/basic-ribbed-top-white.jpg`,
        quantity: 2,
        maxQuantity: 5,
        status: 'available',
      },
    ])
  })

  it('counts units, not lines, for the header (AC 1: one line ×2 → 2)', () => {
    const cart = cartOf([cartItem(RIBBED_TOP_WHITE_S, 2)])
    expect(cart.itemCount).toBe(1)
    expect(fromServerCart(cart, IMAGES).unitCount).toBe(2)
  })

  it('copies the API totals and checkout flag', () => {
    const view = fromServerCart(cartOf([cartItem(RIBBED_TOP_WHITE_S, 2), cartItem(TSHIRT_BLACK_M, 2)]), IMAGES)
    expect(view.subtotal).toBe(600)
    expect(view.shipping).toEqual({ fee: 50, total: 650, canCheckout: false })
    expect(view.lines[1].status).toBe('quantityReduced')
  })

  it('uses the placeholder when a line has no image', () => {
    const view = fromServerCart(cartOf([cartItem(RIBBED_TOP_WHITE_S, 1, { imageUrl: null })]), IMAGES)
    expect(view.lines[0].imageSrc).toBe(PLACEHOLDER_IMAGE)
  })

  it('maps an empty cart', () => {
    expect(fromServerCart(emptyCart, IMAGES)).toEqual({
      lines: [],
      unitCount: 0,
      subtotal: 0,
      shipping: { fee: 0, total: 0, canCheckout: false },
    })
  })
})

describe('unitCount', () => {
  it('sums the quantities', () => {
    expect(unitCount([{ quantity: 2 }, { quantity: 3 }])).toBe(5)
    expect(unitCount([])).toBe(0)
  })
})

describe('EMPTY_GUEST_CART', () => {
  it('has no shipping block', () => {
    expect(EMPTY_GUEST_CART).toEqual({ lines: [], unitCount: 0, subtotal: 0, shipping: null })
  })
})
