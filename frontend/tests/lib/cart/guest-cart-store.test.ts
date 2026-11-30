import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addToGuestCart,
  clearGuestCart,
  GUEST_CART_KEY,
  readGuestCart,
  removeFromGuestCart,
  setGuestQuantity,
  useGuestCart,
  useGuestUnitCount,
} from '@/lib/cart/guest-cart-store'

const top = { variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }
const tee = { variantId: 102, slug: 'classic-cotton-t-shirt', quantity: 1 }

const stored = () => localStorage.getItem(GUEST_CART_KEY)

/** What another tab does: change the stored value, then the browser fires `storage` here. */
function changeFromAnotherTab(value: string | null, key: string | null = GUEST_CART_KEY) {
  if (value === null) localStorage.removeItem(GUEST_CART_KEY)
  else localStorage.setItem(GUEST_CART_KEY, value)
  window.dispatchEvent(new StorageEvent('storage', { key }))
}

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('guest cart store', () => {
  it('saves lines in localStorage under the versioned key (AC 1)', () => {
    expect(addToGuestCart(top, 5)).toEqual({ kind: 'added', quantity: 2, limit: 5 })
    expect(JSON.parse(stored()!)).toEqual({ lines: [top] })
    expect(readGuestCart()).toEqual([top])
  })

  it('adds up quantities and reports the limit (AC 3)', () => {
    addToGuestCart(tee, 1)
    expect(addToGuestCart(tee, 1)).toEqual({ kind: 'atLimit', quantity: 1, limit: 1 })
    expect(readGuestCart()).toEqual([tee])
  })

  it('does not write when nothing was added', () => {
    addToGuestCart(tee, 1)
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    addToGuestCart(tee, 1)
    expect(setItem).not.toHaveBeenCalled()
  })

  it('sets a quantity, removes a line and clears the cart', () => {
    addToGuestCart(top, 5)
    addToGuestCart(tee, 1)
    setGuestQuantity(902, 4)
    expect(readGuestCart()).toEqual([{ ...top, quantity: 4 }, tee])
    removeFromGuestCart(102)
    expect(readGuestCart()).toEqual([{ ...top, quantity: 4 }])
    clearGuestCart()
    expect(readGuestCart()).toEqual([])
    expect(stored()).toBeNull()
  })

  it('returns the same snapshot object until the cart changes', () => {
    const { result, rerender } = renderHook(() => useGuestCart())
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
    act(() => {
      addToGuestCart(top, 5)
    })
    expect(result.current).not.toBe(first)
    expect(result.current).toEqual([top])
  })

  it('updates subscribers in this tab at once (header count)', () => {
    const { result } = renderHook(() => useGuestUnitCount())
    expect(result.current).toBe(0)
    act(() => {
      addToGuestCart(top, 5)
    })
    expect(result.current).toBe(2)
    act(() => {
      addToGuestCart(tee, 1)
    })
    expect(result.current).toBe(3)
  })

  it('follows changes made in another tab (AC 2)', () => {
    const { result } = renderHook(() => useGuestUnitCount())
    act(() => changeFromAnotherTab(JSON.stringify({ lines: [{ ...top, quantity: 4 }] })))
    expect(result.current).toBe(4)
    act(() => changeFromAnotherTab(null, null))
    expect(result.current).toBe(0)
  })

  it("reads another tab's change even when no component is subscribed (login form submit)", () => {
    addToGuestCart(top, 5)
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify({ lines: [tee] }))
    expect(readGuestCart()).toEqual([tee])
  })

  it('ignores storage events for other keys', () => {
    const { result } = renderHook(() => useGuestUnitCount())
    act(() => {
      addToGuestCart(top, 5)
      localStorage.setItem('other', 'x')
      window.dispatchEvent(new StorageEvent('storage', { key: 'other' }))
    })
    expect(result.current).toBe(2)
  })

  it('stops listening to storage events when nothing subscribes', () => {
    const remove = vi.spyOn(window, 'removeEventListener')
    const { unmount } = renderHook(() => useGuestCart())
    unmount()
    expect(remove).toHaveBeenCalledWith('storage', expect.any(Function))
  })

  it('cleans a malformed stored cart quietly and writes the clean copy back', () => {
    const malformed = { lines: [top, { variantId: 'x' }, { ...top, quantity: 4 }, ...Array(3).fill(null)] }
    act(() => changeFromAnotherTab(JSON.stringify(malformed)))
    expect(readGuestCart()).toEqual([{ ...top, quantity: 5 }])
    expect(JSON.parse(stored()!)).toEqual({ lines: [{ ...top, quantity: 5 }] })
  })

  it('treats text that is not JSON as an empty cart and removes it', () => {
    act(() => changeFromAnotherTab('not json'))
    expect(readGuestCart()).toEqual([])
    expect(stored()).toBeNull()
  })
})

describe('guest cart store without localStorage', () => {
  async function freshStore() {
    vi.resetModules()
    return import('@/lib/cart/guest-cart-store')
  }

  it('keeps the cart in memory when localStorage throws, without an error', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const store = await freshStore()
    expect(store.readGuestCart()).toEqual([])
    expect(store.addToGuestCart(top, 5).kind).toBe('added')
    expect(store.readGuestCart()).toEqual([top])
    store.setGuestQuantity(902, 3)
    expect(store.readGuestCart()).toEqual([{ ...top, quantity: 3 }])
    expect(setItem).not.toHaveBeenCalled()
  })

  it('falls back to memory when saving fails (storage full or blocked)', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const store = await freshStore()
    expect(store.addToGuestCart(top, 5).kind).toBe('added')
    expect(store.readGuestCart()).toEqual([top])
    store.addToGuestCart(tee, 1)
    expect(store.readGuestCart()).toEqual([top, tee])
  })
})
