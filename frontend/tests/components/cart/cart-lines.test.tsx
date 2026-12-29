import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CartLines } from '@/components/cart/cart-lines'
import { lineView } from '../../fixtures/cart'
import { renderWithI18n } from '../../helpers/i18n'

const top = lineView()
const tee = lineView({ key: 'variant-102', variantId: 102, slug: 'classic-cotton-t-shirt', productName: 'Classic Cotton T-Shirt', quantity: 1, maxQuantity: 1 })

describe('CartLines', () => {
  it('lists every line', () => {
    render(<CartLines lines={[top, tee]} />)
    expect(within(screen.getByRole('list', { name: 'Cart items' })).getAllByRole('listitem')).toHaveLength(2)
  })

  it('passes the line with each change', async () => {
    const onQuantityChange = vi.fn()
    const onRemove = vi.fn()
    render(<CartLines lines={[top, tee]} onQuantityChange={onQuantityChange} onRemove={onRemove} />)
    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove Classic Cotton T-Shirt' }))
    expect(onQuantityChange).toHaveBeenCalledWith(top, 3)
    expect(onRemove).toHaveBeenCalledWith(tee)
  })

  it('disables only the line being saved', () => {
    render(<CartLines lines={[top, tee]} onRemove={vi.fn()} pendingKey={tee.key} />)
    expect(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Remove Classic Cotton T-Shirt' })).toBeDisabled()
  })
})

describe('CartLines in Arabic', () => {
  it('names the list in Arabic', () => {
    renderWithI18n(<CartLines lines={[top, tee]} />, 'ar')
    expect(within(screen.getByRole('list', { name: 'منتجات السلة' })).getAllByRole('listitem')).toHaveLength(2)
  })
})
