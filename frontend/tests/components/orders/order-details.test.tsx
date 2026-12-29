import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrderDetails } from '@/components/orders/order-details'
import { formatCairoDate } from '@/lib/format/date'
import { confirmedOrder, pendingOrder } from '../../fixtures/orders'
import { renderWithI18n } from '../../helpers/i18n'

const valueOf = (term: string) => screen.getByText(term, { selector: 'dt' }).nextSibling

describe('OrderDetails (FR-030)', () => {
  it('shows the number, status and dates in Cairo time', () => {
    render(<OrderDetails order={pendingOrder} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Order ORD-0009' })).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    // 10:15 UTC is 12:15 in Cairo in November.
    expect(valueOf('Placed')).toHaveTextContent('30 Nov 2026, 12:15')
    expect(valueOf('Payment')).toHaveTextContent('Cash on delivery')
  })

  it('lists the snapshot items with unit prices, quantities and line totals', () => {
    render(<OrderDetails order={pendingOrder} />)
    const items = within(screen.getByRole('region', { name: 'Items' })).getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveTextContent('Basic Ribbed Top')
    expect(items[0]).toHaveTextContent('White / S')
    expect(items[0]).toHaveTextContent(/EGP.300\.00 × 2/)
    expect(items[0]).toHaveTextContent(/EGP.600\.00/)
  })

  it('shows the stored subtotal, shipping fee and total', () => {
    render(<OrderDetails order={pendingOrder} />)
    expect(valueOf('Subtotal')).toHaveTextContent(/EGP.600\.00/)
    expect(valueOf('Shipping')).toHaveTextContent(/EGP.50\.00/)
    expect(valueOf('Total')).toHaveTextContent(/EGP.650\.00/)
  })

  it('shows the shipping details and notes', () => {
    render(<OrderDetails order={pendingOrder} />)
    const shipping = screen.getByRole('region', { name: 'Shipping to' })
    expect(shipping).toHaveTextContent('Demo Customer')
    expect(shipping).toHaveTextContent('+201000000002')
    expect(shipping).toHaveTextContent('12 Tahrir Street, Downtown')
    expect(shipping).toHaveTextContent('Cairo')
    expect(shipping).toHaveTextContent('Notes: Call before delivery')
  })

  it('leaves out notes when there are none', () => {
    render(<OrderDetails order={confirmedOrder} />)
    expect(screen.getByRole('region', { name: 'Shipping to' })).not.toHaveTextContent('Notes')
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
  })

  it('offers cancelling a Pending order (AC 9)', () => {
    render(<OrderDetails order={pendingOrder} />)
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument()
  })

  it.each(['Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const)('offers no cancel for a %s order (AC 9)', (status) => {
    render(<OrderDetails order={{ ...confirmedOrder, status, canCancel: false }} />)
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })
})

describe('OrderDetails in Arabic', () => {
  it('labels everything in Arabic, with Arabic dates, keeping the stored data as entered', () => {
    renderWithI18n(<OrderDetails order={pendingOrder} />, 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'طلب ORD-0009' })).toBeInTheDocument()
    expect(screen.getByText('مستني التأكيد')).toBeInTheDocument()
    expect(valueOf('اتعمل في')).toHaveTextContent(formatCairoDate(pendingOrder.createdAt, 'ar'))
    expect(valueOf('الدفع')).toHaveTextContent('كاش عند الاستلام')
    const items = within(screen.getByRole('region', { name: 'المنتجات' })).getAllByRole('listitem')
    expect(within(items[0]).getByText('Basic Ribbed Top').tagName).toBe('BDI')
    const shipping = screen.getByRole('region', { name: 'الشحن لـ' })
    expect(within(shipping).getByText('+201000000002').tagName).toBe('BDI')
    expect(shipping).toHaveTextContent('ملاحظات: Call before delivery')
    expect(screen.getByRole('button', { name: 'الغي الطلب' })).toBeInTheDocument()
  })
})
