import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProductFilters } from '@/components/admin/products/product-filters'
import { ProductTable } from '@/components/admin/products/product-table'
import { parseAdminProductQuery } from '@/lib/admin/products/list-query'
import type { AdminProductListItem } from '@/lib/api/admin/types'
import { CATEGORY_TREE } from '../../../fixtures/admin'
import { formatMoney } from '@/lib/format/money'
import { renderWithI18n } from '../../../helpers/i18n'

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
    render(<ProductTable products={[listItem()]} imagesBaseUrl="http://api.test" />)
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
    render(<ProductTable products={[listItem({ isActive: false, isFeatured: false, hasLowStock: false, mainImageUrl: null })]} imagesBaseUrl="http://api.test" />)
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

describe('product list in Arabic', () => {
  it('shows the table in Arabic, keeping product data as entered', () => {
    renderWithI18n(<ProductTable products={[listItem()]} imagesBaseUrl="http://api.test" />, 'ar')
    const table = screen.getByRole('table', { name: 'المنتجات' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'الصورة',
      'الاسم',
      'القسم',
      'السعر',
      'الحالة',
      'الأنواع',
      'المخزون',
    ])
    const row = within(table).getAllByRole('row')[1]
    expect(within(row).getByRole('link', { name: 'Classic Cotton T-Shirt' }).firstElementChild?.tagName).toBe('BDI')
    expect(within(row).getByText('T-Shirts').tagName).toBe('BDI')
    expect(within(row).getByText(formatMoney(350, 'ar'), { normalizer: (text) => text })).toBeInTheDocument()
    expect(within(row).getByText('متاح')).toBeInTheDocument()
    expect(within(row).getByText('مميز')).toBeInTheDocument()
    expect(within(row).getByText('مخزون قليل')).toBeInTheDocument()
  })

  it('shows an inactive product in Arabic', () => {
    renderWithI18n(<ProductTable products={[listItem({ isActive: false, isFeatured: false })]} imagesBaseUrl="http://api.test" />, 'ar')
    expect(screen.getByText('مش متاح')).toBeInTheDocument()
  })

  it('labels the filters in Arabic', () => {
    renderWithI18n(<ProductFilters query={parseAdminProductQuery({})} categories={CATEGORY_TREE} />, 'ar')
    const form = screen.getByRole('form', { name: 'فلتر المنتجات' })
    expect(within(form).getByLabelText('بحث')).toHaveAttribute('placeholder', 'الاسم أو الرابط أو الكود')
    expect(within(form).getByLabelText('الحالة')).toHaveTextContent('الكلمتاحمش متاح')
    expect(within(form).getByLabelText('المخزون')).toHaveTextContent('الكلمخزون قليلمخزونه مش قليل')
    expect(within(form).getByRole('option', { name: 'السعر: من الأرخص للأغلى' })).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'طبق' })).toBeInTheDocument()
    expect(within(form).getByRole('link', { name: 'امسح' })).toHaveAttribute('href', '/admin/products')
  })
})
