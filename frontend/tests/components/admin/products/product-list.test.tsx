import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProductFilters } from '@/components/admin/products/product-filters'
import { ProductTable } from '@/components/admin/products/product-table'
import { parseAdminProductQuery } from '@/lib/admin/products/list-query'
import type { AdminProductListItem } from '@/lib/api/admin/types'
import { CATEGORY_TREE } from '../../../fixtures/admin'

function listItem(overrides: Partial<AdminProductListItem> = {}): AdminProductListItem {
  return {
    id: 1,
    name: 'Classic Cotton T-Shirt',
    slug: 'classic-cotton-t-shirt',
    category: { id: 4, name: 'T-Shirts' },
    price: 350,
    isActive: true,
    isFeatured: true,
    variantCount: 2,
    totalStock: 11,
    mainImageUrl: '/images/products/classic-cotton-t-shirt-black.jpg',
    hasLowStock: true,
    ...overrides,
  }
}

describe('ProductTable', () => {
  it('shows every column, the name linking to the edit page', () => {
    render(<ProductTable products={[listItem()]} />)
    const row = within(screen.getByRole('table', { name: 'Products' })).getAllByRole('row')[1]
    expect(within(row).getByRole('link', { name: 'Classic Cotton T-Shirt' })).toHaveAttribute('href', '/admin/products/1')
    expect(row).toHaveTextContent('T-Shirts')
    expect(row).toHaveTextContent(/EGP.350\.00/)
    expect(row).toHaveTextContent('Active')
    expect(row).toHaveTextContent('Featured')
    expect(row).toHaveTextContent('Low stock')
    const cells = within(row).getAllByRole('cell')
    expect(cells.map((cell) => cell.dataset.label)).toEqual(['Image', 'Name', 'Category', 'Price', 'Status', 'Variants', 'Stock'])
    expect(cells[5]).toHaveTextContent('2')
    expect(cells[6]).toHaveTextContent(/^11Low stock$/)
    const img = within(row).getByRole('img', { name: 'Classic Cotton T-Shirt' })
    expect(decodeURIComponent(img.getAttribute('src') ?? '')).toContain('http://api.test/images/products/classic-cotton-t-shirt-black.jpg')
  })

  it('marks inactive, not featured products without low stock plainly, with the placeholder image', () => {
    render(<ProductTable products={[listItem({ isActive: false, isFeatured: false, hasLowStock: false, mainImageUrl: null })]} />)
    const row = screen.getAllByRole('row')[1]
    expect(row).toHaveTextContent('Inactive')
    expect(row).not.toHaveTextContent('Featured')
    expect(row).not.toHaveTextContent('Low stock')
    expect(within(row).getByRole('img')).toHaveAttribute('src', '/placeholder.svg')
  })
})

describe('ProductFilters', () => {
  it('is a GET form on the list, starting from the current query', () => {
    render(<ProductFilters query={parseAdminProductQuery({ search: 'tee', active: 'false', featured: 'true', sort: 'priceAsc' })} categories={CATEGORY_TREE} />)
    const form = screen.getByRole('form', { name: 'Filter products' })
    expect(form).toHaveAttribute('action', '/admin/products')
    expect(form).toHaveAttribute('method', 'get')
    expect(screen.getByLabelText('Search')).toHaveValue('tee')
    expect(screen.getByLabelText('Category')).toHaveValue('')
    expect(screen.getByLabelText('Status')).toHaveValue('false')
    expect(screen.getByLabelText('Featured')).toHaveValue('true')
    expect(screen.getByLabelText('Stock')).toHaveValue('')
    expect(screen.getByLabelText('Sort by')).toHaveValue('priceAsc')
    expect(screen.getByRole('link', { name: 'Clear' })).toHaveAttribute('href', '/admin/products')
  })

  it('offers only child categories, grouped under their parent', () => {
    render(<ProductFilters query={parseAdminProductQuery({})} categories={CATEGORY_TREE} />)
    const select = screen.getByLabelText('Category')
    expect(within(select).getAllByRole('group').map((group) => group.getAttribute('label'))).toEqual(['Men', 'Shoes', 'Women'])
    expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'All categories',
      'Shirts',
      'T-Shirts',
      'Sneakers',
      'Tops',
    ])
  })
})
