import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrderFilters } from '@/components/admin/orders/order-filters'
import { OrderTable } from '@/components/admin/orders/order-table'
import { formatCairoDate } from '@/lib/format/date'
import { formatMoney } from '@/lib/format/money'
import { renderWithI18n } from '../../../helpers/i18n'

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

describe('order list in Arabic', () => {
  it('labels the table in Arabic, with Arabic dates and EGP, keeping customer data as entered', () => {
    renderWithI18n(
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
      'ar',
    )
    const table = screen.getByRole('table', { name: 'الطلبات' })
    const cells = within(within(table).getAllByRole('row')[1]).getAllByRole('cell')
    expect(cells.map((cell) => cell.dataset.label)).toEqual(['الطلب', 'اتعمل في', 'العميل', 'الحالة', 'عدد القطع', 'الإجمالي'])
    expect(within(cells[0]).getByText('ORD-0003').tagName).toBe('BDI')
    expect(cells[1]).toHaveTextContent(formatCairoDate('2026-03-31T21:59:00Z', 'ar'))
    expect(within(cells[2]).getByText('customer@store.local').tagName).toBe('BDI')
    expect(cells[3]).toHaveTextContent('اتلغى')
    expect(cells[5].textContent).toBe(formatMoney(99, 'ar'))
  })

  it('labels the filters in Arabic', () => {
    renderWithI18n(<OrderFilters query={{ page: 1 }} />, 'ar')
    const form = screen.getByRole('form', { name: 'فلترة الطلبات' })
    expect(within(form).getByLabelText('بحث')).toHaveAttribute('placeholder', 'رقم الطلب أو إيميل العميل')
    expect(within(form).getByRole('option', { name: 'أي حالة' })).toBeInTheDocument()
    expect(within(form).getByRole('option', { name: 'اتلغى' })).toHaveValue('Cancelled')
    expect(within(form).getByLabelText('من تاريخ')).toBeInTheDocument()
    expect(within(form).getByLabelText('لحد تاريخ')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'طبق' })).toBeInTheDocument()
    expect(within(form).getByRole('link', { name: 'امسح الفلاتر' })).toHaveAttribute('href', '/admin/orders')
  })
})
