import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ErrorPage from '@/app/error'

describe('error page', () => {
  it('never shows the error message itself', () => {
    render(<ErrorPage error={new Error('SQL timeout at db-01')} retry={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.queryByText(/SQL timeout/)).not.toBeInTheDocument()
  })
})
