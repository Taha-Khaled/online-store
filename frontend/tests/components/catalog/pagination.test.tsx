import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Pagination } from '@/components/catalog/pagination'
import { parseProductQuery } from '@/lib/catalog/product-query'

describe('Pagination', () => {
  it('is hidden when everything fits on one page', () => {
    const { container } = render(<Pagination query={parseProductQuery({})} totalPages={1} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('on the first page links only forward, keeping the filters', () => {
    render(<Pagination query={parseProductQuery({ category: 'men', sort: 'priceAsc' })} totalPages={2} />)
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Next page' })).toHaveAttribute(
      'href',
      '/products?category=men&sort=priceAsc&page=2',
    )
  })

  it('on the last page links only back; page 1 is the canonical URL without page', () => {
    render(<Pagination query={parseProductQuery({ search: 'tee', page: '2' })} totalPages={2} />)
    expect(screen.getByRole('link', { name: 'Previous page' })).toHaveAttribute('href', '/products?search=tee')
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  })

  it('in the middle links both ways', () => {
    render(<Pagination query={parseProductQuery({ page: '2' })} totalPages={3} />)
    expect(screen.getByRole('link', { name: 'Previous page' })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: 'Next page' })).toHaveAttribute('href', '/products?page=3')
  })
})
