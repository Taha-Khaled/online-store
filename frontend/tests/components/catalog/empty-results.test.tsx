import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyResults } from '@/components/catalog/empty-results'

describe('EmptyResults', () => {
  it('says nothing was found and offers to clear the filters', () => {
    render(<EmptyResults />)
    expect(screen.getByRole('heading', { name: 'No products found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute('href', '/products')
  })

  it('accepts a custom message and action', () => {
    render(
      <EmptyResults
        message="This page is past the end of the results."
        actionHref="/products?search=tee"
        actionLabel="Back to page 1"
      />,
    )
    expect(screen.getByText('This page is past the end of the results.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to page 1' })).toHaveAttribute('href', '/products?search=tee')
  })
})
