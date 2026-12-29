import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CartNotice, parseCartNotice } from '@/components/cart/cart-notice'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'

describe('parseCartNotice', () => {
  it('accepts the two notices', () => {
    expect(parseCartNotice('empty')).toBe('empty')
    expect(parseCartNotice('unavailable')).toBe('unavailable')
  })

  it.each([undefined, '', 'other', ['empty'], 1])('ignores %j', (value) => {
    expect(parseCartNotice(value)).toBeUndefined()
  })
})

describe('CartNotice', () => {
  it('explains an empty cart (AC 11)', () => {
    render(<CartNotice notice="empty" messages={en.cart} />)
    expect(screen.getByRole('status')).toHaveTextContent('Your cart is empty.')
  })

  it('explains a cart that cannot be checked out', () => {
    render(<CartNotice notice="unavailable" messages={en.cart} />)
    expect(screen.getByRole('status')).toHaveTextContent('Some items in your cart need your attention before checkout.')
  })

  it('renders nothing without a notice', () => {
    const { container } = render(<CartNotice notice={undefined} messages={en.cart} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the messages it is given, e.g. in Arabic', () => {
    const { rerender } = render(<CartNotice notice="empty" messages={ar.cart} />)
    expect(screen.getByRole('status')).toHaveTextContent(ar.cart.noticeEmpty)
    rerender(<CartNotice notice="unavailable" messages={ar.cart} />)
    expect(screen.getByRole('status')).toHaveTextContent(ar.cart.noticeUnavailable)
  })
})
