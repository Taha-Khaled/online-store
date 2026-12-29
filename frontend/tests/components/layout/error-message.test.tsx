import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorMessage } from '@/components/layout/error-message'
import { ar } from '@/i18n/dictionaries/ar'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { renderWithI18n } from '../../helpers/i18n'

describe('ErrorMessage', () => {
  it('shows only the friendly text and a way home', () => {
    render(<ErrorMessage retry={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByText(GENERIC_ERROR_MESSAGE)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })

  it('shows the friendly text in Arabic', () => {
    renderWithI18n(<ErrorMessage retry={vi.fn()} />, 'ar')
    expect(screen.getByRole('heading', { name: 'حصلت مشكلة' })).toBeInTheDocument()
    expect(screen.getByText(ar.errors.generic)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'جرب تاني' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ارجع للصفحة الرئيسية' })).toHaveAttribute('href', '/')
  })

  it('retries when asked', async () => {
    const retry = vi.fn()
    render(<ErrorMessage retry={retry} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledOnce()
  })
})
