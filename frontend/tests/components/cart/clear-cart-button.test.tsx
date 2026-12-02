import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ClearCartButton } from '@/components/cart/clear-cart-button'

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
