import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BestSellers } from '@/components/admin/dashboard/best-sellers'
import { LowStockList } from '@/components/admin/dashboard/low-stock-list'
import { StatsCards } from '@/components/admin/dashboard/stats-cards'
import { dashboardStats } from '../../../fixtures/admin'

const valueOf = (term: string) => screen.getByText(term, { selector: 'dt' }).nextSibling

describe('StatsCards (FR-008)', () => {
  it('shows revenue in EGP and the order total', () => {
    render(<StatsCards stats={dashboardStats()} />)
    expect(valueOf('Revenue')).toHaveTextContent(/EGP.5,200\.00/)
    expect(valueOf('Orders')).toHaveTextContent('8')
  })

  it('shows all five statuses, zeros included, each linking to the filtered order list', () => {
    render(
      <StatsCards
        stats={dashboardStats({ ordersByStatus: { pending: 2, confirmed: 0, shipped: 1, delivered: 3, cancelled: 0 } })}
      />,
    )
    const links = within(screen.getByRole('list', { name: 'Orders by status' })).getAllByRole('link')
    expect(links.map((link) => [link.getAttribute('aria-label'), link.getAttribute('href')])).toEqual([
      ['Pending: 2 orders', '/admin/orders?status=Pending'],
      ['Confirmed: 0 orders', '/admin/orders?status=Confirmed'],
      ['Shipped: 1 order', '/admin/orders?status=Shipped'],
      ['Delivered: 3 orders', '/admin/orders?status=Delivered'],
      ['Cancelled: 0 orders', '/admin/orders?status=Cancelled'],
    ])
  })
})

describe('BestSellers', () => {
  it('lists products with units sold, linking to their edit pages', () => {
    render(<BestSellers items={dashboardStats().bestSellers} />)
    const rows = within(screen.getByRole('region', { name: 'Best sellers' })).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('Classic Cotton T-Shirt4 sold')
    expect(within(rows[0]).getByRole('link')).toHaveAttribute('href', '/admin/products/1')
  })

  it('says when nothing was sold', () => {
    render(<BestSellers items={[]} />)
    expect(screen.getByText('No sales in this range.')).toBeInTheDocument()
  })
})

describe('LowStockList (FR-010)', () => {
  it('links each variant to the product list searched by its SKU', () => {
    render(<LowStockList items={dashboardStats().lowStockVariants} />)
    const row = within(screen.getByRole('region', { name: 'Low stock' })).getByRole('listitem')
    expect(row).toHaveTextContent('Classic Cotton T-Shirt')
    expect(row).toHaveTextContent('Black / M · MTS-001-BLK-M')
    expect(row).toHaveTextContent('1 left')
    expect(within(row).getByRole('link')).toHaveAttribute('href', '/admin/products?search=MTS-001-BLK-M')
  })

  it('says when no variant is low', () => {
    render(<LowStockList items={[]} />)
    expect(screen.getByText('No low-stock variants.')).toBeInTheDocument()
  })
})
