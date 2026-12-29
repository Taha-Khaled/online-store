import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ClearCartButton } from '@/components/cart/clear-cart-button'
import { renderWithI18n } from '../../helpers/i18n'

describe('ClearCartButton', () => {
  it('clears only after the user confirms', async () => {
    const onConfirm = vi.fn()
    render(<ClearCartButton onConfirm={onConfirm} />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear cart' }))
    expect(screen.getByRole('alertdialog', { name: 'Clear your cart?' })).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Clear cart' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('does nothing when the user keeps the items', async () => {
    const onConfirm = vi.fn()
    render(<ClearCartButton onConfirm={onConfirm} />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear cart' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep items' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('can be disabled', () => {
    render(<ClearCartButton onConfirm={vi.fn()} disabled />)
    expect(screen.getByRole('button', { name: 'Clear cart' })).toBeDisabled()
  })
})

describe('ClearCartButton in Arabic', () => {
  it('asks for confirmation in Arabic', async () => {
    const onConfirm = vi.fn()
    renderWithI18n(<ClearCartButton onConfirm={onConfirm} />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'فضي السلة' }))
    expect(screen.getByRole('alertdialog', { name: 'متأكد إنك عايز تفضي السلة؟' })).toHaveTextContent('كل المنتجات اللي في سلتك هتتشال.')
    await userEvent.click(screen.getByRole('button', { name: 'لأ، سيب المنتجات' }))
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
