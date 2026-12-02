import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChangedItems } from '@/components/checkout/changed-items'

describe('ChangedItems', () => {
  it('lists each changed item with what can still be bought, and links back to the cart (AC 7)', () => {
    render(
      <ChangedItems
        items={[
          { name: 'Classic Cotton T-Shirt', colorName: 'Black', sizeName: 'M', status: 'quantityReduced', maxQuantity: 1 },
          { name: 'Linen Summer Shirt', colorName: 'Beige', sizeName: 'M', status: 'outOfStock', maxQuantity: 0 },
          { name: 'An item', colorName: null, sizeName: null, status: 'unavailable', maxQuantity: 0 },
        ]}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Your order was not placed: some items in your cart changed.')
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Classic Cotton T-Shirt (Black / M) — only 1 available',
      'Linen Summer Shirt (Beige / M) — out of stock',
      'An item — no longer available',
    ])
    expect(screen.getByRole('link', { name: 'Review your cart' })).toHaveAttribute('href', '/cart')
  })

  it('says a reduced item with nothing left is out of stock', () => {
    render(<ChangedItems items={[{ name: 'Tee', colorName: 'Black', sizeName: 'M', status: 'quantityReduced', maxQuantity: 0 }]} />)
    expect(screen.getByRole('listitem')).toHaveTextContent('Tee (Black / M) — out of stock')
  })

  it('still explains and links to the cart when no item is listed', () => {
    render(<ChangedItems items={[]} />)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Review your cart' })).toBeInTheDocument()
  })
})
