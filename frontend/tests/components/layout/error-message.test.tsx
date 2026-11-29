import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorMessage } from '@/components/layout/error-message'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'

describe('ErrorMessage', () => {
  it('shows only the friendly text and a way home', () => {
    render(<ErrorMessage retry={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByText(GENERIC_ERROR_MESSAGE)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })

  it('retries when asked', async () => {
    const retry = vi.fn()
    render(<ErrorMessage retry={retry} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledOnce()
  })
})
