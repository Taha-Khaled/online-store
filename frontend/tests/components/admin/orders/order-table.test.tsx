import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrderFilters } from '@/components/admin/orders/order-filters'
import { OrderTable } from '@/components/admin/orders/order-table'

describe('OrderTable', () => {
  it('labels every cell with its column for the stacked phone layout', () => {
    render(
      <OrderTable
        orders={[
          {
            id: 3,
            orderNumber: 'ORD-0003',
            status: 'Cancelled',
            customerName: 'Demo Customer',
            customerEmail: 'customer@store.local',
            itemCount: 4,
            total: 99,
            createdAt: '2026-03-31T21:59:00Z',
          },
        ]}
      />,
    )
    const cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell')
    expect(cells.map((cell) => cell.dataset.label)).toEqual(['Order', 'Placed', 'Customer', 'Status', 'Items', 'Total'])
    // 21:59 UTC on 31 March is 23:59 in Cairo (winter time, UTC+2).
    expect(within(cells[1]).getByText('31 Mar 2026, 23:59')).toHaveAttribute('dateTime', '2026-03-31T21:59:00Z')
    expect(cells[3]).toHaveTextContent('Cancelled')
    expect(cells[4]).toHaveTextContent('4')
  })
})

describe('OrderFilters', () => {
  it('is a GET form to the order list offering every status', () => {
    render(<OrderFilters query={{ page: 1 }} />)
    const form = screen.getByRole('form', { name: 'Filter orders' })
    expect(form).toHaveAttribute('action', '/admin/orders')
    expect(form).toHaveAttribute('method', 'get')
    expect(within(screen.getByLabelText('Status')).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Any status',
      'Pending',
      'Confirmed',
      'Shipped',
      'Delivered',
      'Cancelled',
    ])
    expect(screen.getByLabelText('Placed from')).toHaveAttribute('type', 'date')
    expect(screen.getByRole('link', { name: 'Clear' })).toHaveAttribute('href', '/admin/orders')
  })
})
