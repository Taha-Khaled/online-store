import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MergeResultNotice } from '@/components/layout/merge-result-notice'
import { MERGE_COOKIE, type MergeOutcome, serializeMergeResult } from '@/lib/auth/merge-cookie'
import { addToGuestCart, clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }))

const TOP = { variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }
let nextId = 0

function outcome(overrides: Partial<MergeOutcome> = {}): MergeOutcome {
  nextId += 1
  return { id: `merge-${nextId}`, ok: true, adjustments: [], more: 0, ...overrides }
}

/** As Next.js writes it: the serialized value, URL-encoded. */
const encodeMergeResult = (o: MergeOutcome) => encodeURIComponent(serializeMergeResult(o))

function setMergeCookie(value: string) {
  document.cookie = `${MERGE_COOKIE}=${value}; Path=/`
}

const hasMergeCookie = () => document.cookie.includes(`${MERGE_COOKIE}=`)

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue('/checkout')
  document.cookie = `${MERGE_COOKIE}=; Max-Age=0; Path=/`
  localStorage.clear()
  clearGuestCart()
  addToGuestCart(TOP, 5)
})

describe('MergeResultNotice', () => {
  it('clears the guest cart and deletes the cookie after a successful merge, showing nothing more (AC 4)', () => {
    setMergeCookie(encodeMergeResult(outcome()))
    const { container } = render(<MergeResultNotice />)
    expect(readGuestCart()).toEqual([])
    expect(hasMergeCookie()).toBe(false)
    expect(container).toBeEmptyDOMElement()
  })

  it('keeps the guest cart when the merge failed (FR-020)', () => {
    setMergeCookie(encodeMergeResult(outcome({ ok: false })))
    render(<MergeResultNotice />)
    expect(readGuestCart()).toEqual([TOP])
    expect(hasMergeCookie()).toBe(false)
  })

  it('lists what was skipped or reduced, naming each product and why (FR-021)', () => {
    setMergeCookie(
      encodeMergeResult(
        outcome({
          adjustments: [
            { name: 'Classic Cotton T-Shirt', reason: 'outOfStock', quantity: 0 },
            { name: 'Basic Ribbed Top', reason: 'quantityReduced', quantity: 1 },
            { name: null, reason: 'variantNotFound', quantity: 0 },
            { name: 'Satin Blouse', reason: 'cartFull', quantity: 0 },
          ],
          more: 2,
        }),
      ),
    )
    render(<MergeResultNotice />)
    const notice = screen.getByRole('status')
    expect(notice).toHaveTextContent('Some items from your cart changed:')
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Classic Cotton T-Shirt — out of stock',
      'Basic Ribbed Top — quantity reduced to 1',
      'An item — no longer available',
      'Satin Blouse — your cart is full',
    ])
    expect(notice).toHaveTextContent('and 2 more items')
  })

  it('says "1 more item" in the singular', () => {
    setMergeCookie(encodeMergeResult(outcome({ more: 1 })))
    render(<MergeResultNotice />)
    expect(screen.getByRole('status')).toHaveTextContent('and 1 more item')
  })

  it('tells what changed in Arabic, keeping product names as entered', () => {
    setMergeCookie(
      encodeMergeResult(
        outcome({
          adjustments: [
            { name: 'Classic Cotton T-Shirt', reason: 'outOfStock', quantity: 0 },
            { name: 'Basic Ribbed Top', reason: 'quantityReduced', quantity: 1 },
            { name: null, reason: 'variantNotFound', quantity: 0 },
            { name: 'Satin Blouse', reason: 'cartFull', quantity: 0 },
          ],
          more: 2,
        }),
      ),
    )
    renderWithI18n(<MergeResultNotice />, 'ar')
    const notice = screen.getByRole('status')
    expect(notice).toHaveTextContent('فيه حاجات اتغيرت في سلتك:')
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Classic Cotton T-Shirt — خلصت',
      'Basic Ribbed Top — قللنا الكمية لـ 1',
      'منتج — مبقاش متاح',
      'Satin Blouse — سلتك اتملت',
    ])
    expect(notice).toHaveTextContent('ومنتجين كمان')
    expect(screen.getByRole('button', { name: 'اقفل' })).toBeInTheDocument()
  })

  it('can be dismissed', async () => {
    setMergeCookie(encodeMergeResult(outcome({ adjustments: [{ name: 'Tee', reason: 'outOfStock', quantity: 0 }] })))
    render(<MergeResultNotice />)
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('hides the summary after the next navigation', () => {
    setMergeCookie(encodeMergeResult(outcome({ adjustments: [{ name: 'Tee', reason: 'outOfStock', quantity: 0 }] })))
    const { rerender } = render(<MergeResultNotice />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    vi.mocked(usePathname).mockReturnValue('/cart')
    rerender(<MergeResultNotice />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('does not show the summary again when the customer comes back to the landing page', () => {
    setMergeCookie(encodeMergeResult(outcome({ adjustments: [{ name: 'Tee', reason: 'outOfStock', quantity: 0 }] })))
    const { rerender } = render(<MergeResultNotice />)
    vi.mocked(usePathname).mockReturnValue('/cart')
    act(() => rerender(<MergeResultNotice />))
    vi.mocked(usePathname).mockReturnValue('/checkout')
    act(() => rerender(<MergeResultNotice />))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('reads a cookie that arrives with a later navigation (the login redirect)', () => {
    const { rerender } = render(<MergeResultNotice />)
    expect(readGuestCart()).toEqual([TOP])
    setMergeCookie(encodeMergeResult(outcome()))
    vi.mocked(usePathname).mockReturnValue('/')
    act(() => rerender(<MergeResultNotice />))
    expect(readGuestCart()).toEqual([])
  })

  it('never handles the same outcome twice', () => {
    const value = encodeMergeResult(outcome({ adjustments: [{ name: 'Tee', reason: 'outOfStock', quantity: 0 }] }))
    setMergeCookie(value)
    const first = render(<MergeResultNotice />)
    first.unmount()
    addToGuestCart(TOP, 5)
    setMergeCookie(value)
    render(<MergeResultNotice />)
    expect(readGuestCart()).toEqual([TOP])
    expect(hasMergeCookie()).toBe(false)
  })

  it('deletes and ignores a cookie it cannot read', () => {
    setMergeCookie('not%20an%20outcome')
    const { container } = render(<MergeResultNotice />)
    expect(hasMergeCookie()).toBe(false)
    expect(readGuestCart()).toEqual([TOP])
    expect(container).toBeEmptyDOMElement()
  })

  it('does nothing without a cookie', () => {
    const { container } = render(<MergeResultNotice />)
    expect(readGuestCart()).toEqual([TOP])
    expect(container).toBeEmptyDOMElement()
  })
})
