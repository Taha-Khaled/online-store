import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CartNotice, parseCartNotice } from '@/components/cart/cart-notice'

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
    render(<CartNotice notice="empty" />)
    expect(screen.getByRole('status')).toHaveTextContent('Your cart is empty.')
  })

  it('explains a cart that cannot be checked out', () => {
    render(<CartNotice notice="unavailable" />)
    expect(screen.getByRole('status')).toHaveTextContent('Some items in your cart need your attention before checkout.')
  })

  it('renders nothing without a notice', () => {
    const { container } = render(<CartNotice notice={undefined} />)
    expect(container).toBeEmptyDOMElement()
  })
})
