import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrderList } from '@/components/orders/order-list'
import { formatCairoDate } from '@/lib/format/date'
import { formatMoney } from '@/lib/format/money'
import { confirmedOrder, orderDetails, pendingOrder, summaryOf } from '../../fixtures/orders'
import { renderWithI18n } from '../../helpers/i18n'

const orders = [summaryOf(pendingOrder), summaryOf(confirmedOrder)]

describe('OrderList (FR-029)', () => {
  it('shows each order in the order given: number linking to it, Cairo date, status, items and total', () => {
    render(<OrderList orders={orders} page={1} totalPages={1} />)
    const rows = within(screen.getByRole('list', { name: 'Orders' })).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByRole('link', { name: 'ORD-0009' })).toHaveAttribute('href', '/account/orders/9')
    expect(rows[0]).toHaveTextContent('30 Nov 2026, 12:15')
    expect(rows[0]).toHaveTextContent('Pending')
    expect(rows[0]).toHaveTextContent('1 item')
    expect(rows[0]).toHaveTextContent(/EGP.650\.00/)
    expect(within(rows[1]).getByRole('link', { name: 'ORD-0006' })).toBeInTheDocument()
    expect(rows[1]).toHaveTextContent('Confirmed')
  })

  it('uses the plural for several lines', () => {
    const twoLines = orderDetails({ items: [...pendingOrder.items, { ...pendingOrder.items[0], productVariantId: 1 }] })
    render(<OrderList orders={[summaryOf(twoLines)]} page={1} totalPages={1} />)
    expect(screen.getByRole('listitem')).toHaveTextContent('2 items')
  })

  it('has no pagination for a single page', () => {
    render(<OrderList orders={orders} page={1} totalPages={1} />)
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('links to the next page from the first, keeping the page in the address', () => {
    render(<OrderList orders={orders} page={1} totalPages={3} />)
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(nav).toHaveTextContent('Page 1 of 3')
    expect(within(nav).queryByRole('link', { name: /Previous/ })).not.toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /Next/ })).toHaveAttribute('href', '/account/orders?page=2')
  })

  it('links back to page 1 without a page number, and has no next link on the last page', () => {
    render(<OrderList orders={orders} page={2} totalPages={2} />)
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(within(nav).getByRole('link', { name: /Previous/ })).toHaveAttribute('href', '/account/orders')
    expect(within(nav).queryByRole('link', { name: /Next/ })).not.toBeInTheDocument()
  })
})

describe('OrderList in Arabic', () => {
  it('shows the date, status, item count and total in Arabic, keeping the order number as is', () => {
    renderWithI18n(<OrderList orders={orders} page={1} totalPages={1} />, 'ar')
    const rows = within(screen.getByRole('list', { name: 'الطلبات' })).getAllByRole('listitem')
    expect(within(rows[0]).getByText('ORD-0009').tagName).toBe('BDI')
    expect(rows[0]).toHaveTextContent(formatCairoDate(pendingOrder.createdAt, 'ar'))
    expect(rows[0]).toHaveTextContent('مستني التأكيد')
    expect(rows[0]).toHaveTextContent('منتج واحد')
    expect(within(rows[0]).getByText(formatMoney(650, 'ar'), { normalizer: (text) => text })).toBeInTheDocument()
    expect(rows[1]).toHaveTextContent('اتأكد')
  })

  it('labels the pagination in Arabic, with arrows that turn in right-to-left', () => {
    renderWithI18n(<OrderList orders={orders} page={2} totalPages={3} />, 'ar')
    const nav = screen.getByRole('navigation', { name: 'الصفحات' })
    expect(nav).toHaveTextContent('صفحة 2 من 3')
    expect(within(nav).getByRole('link', { name: 'اللي قبله' }).querySelector('svg')).toHaveClass('rtl:rotate-180')
    expect(within(nav).getByRole('link', { name: 'اللي بعده' }).querySelector('svg')).toHaveClass('rtl:rotate-180')
  })
})
