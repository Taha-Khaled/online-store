import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Pagination } from '@/components/catalog/pagination'
import { parseProductQuery } from '@/lib/catalog/product-query'
import { renderWithI18n } from '../../helpers/i18n'

describe('Pagination', () => {
  it('is hidden when everything fits on one page', () => {
    const { container } = render(<Pagination query={parseProductQuery({})} totalPages={1} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('speaks Arabic, with arrows that turn for right-to-left', () => {
    renderWithI18n(<Pagination query={parseProductQuery({ page: '2' })} totalPages={3} />, 'ar')
    expect(screen.getByRole('navigation', { name: 'الصفحات' })).toBeInTheDocument()
    expect(screen.getByText('صفحة 2 من 3')).toBeInTheDocument()
    const previous = screen.getByRole('link', { name: 'الصفحة اللي قبل' })
    expect(previous).toHaveTextContent('اللي قبله')
    expect(previous.querySelector('svg')).toHaveClass('rtl:rotate-180')
    expect(screen.getByRole('link', { name: 'الصفحة اللي بعد' }).querySelector('svg')).toHaveClass('rtl:rotate-180')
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
