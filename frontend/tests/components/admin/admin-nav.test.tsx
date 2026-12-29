import { render, screen, within } from '@testing-library/react'
import { usePathname } from 'next/navigation'
import { describe, expect, it, vi } from 'vitest'
import { AdminNav } from '@/components/admin/admin-nav'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }))

function renderAt(pathname: string | null) {
  vi.mocked(usePathname).mockReturnValue(pathname as string)
  render(<AdminNav />)
  return screen.getByRole('navigation', { name: 'Admin' })
}

const current = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)

describe('AdminNav', () => {
  it('links to every admin area and to the store', () => {
    const nav = renderAt('/admin')
    expect(within(nav).getAllByRole('link').map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Dashboard', '/admin'],
      ['Products', '/admin/products'],
      ['Categories', '/admin/categories'],
      ['Orders', '/admin/orders'],
      ['View store', '/'],
    ])
  })

  it('is in Arabic', () => {
    vi.mocked(usePathname).mockReturnValue('/admin/orders')
    renderWithI18n(<AdminNav />, 'ar')
    const nav = screen.getByRole('navigation', { name: 'لوحة التحكم' })
    expect(within(nav).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'الرئيسية',
      'المنتجات',
      'الأقسام',
      'الطلبات',
      'افتح المتجر',
    ])
    expect(current(nav)).toEqual(['الطلبات'])
  })

  it.each([
    ['/admin', 'Dashboard'],
    ['/admin/products', 'Products'],
    ['/admin/products/12', 'Products'],
    ['/admin/products/new', 'Products'],
    ['/admin/orders/8', 'Orders'],
    ['/admin/categories', 'Categories'],
  ])('marks the current area on %s', (pathname, label) => {
    expect(current(renderAt(pathname))).toEqual([label])
  })

  it('marks nothing on an unknown path', () => {
    expect(current(renderAt('/admin/productsx'))).toEqual([])
  })

  it('handles a missing pathname', () => {
    expect(current(renderAt(null))).toEqual([])
  })
})
