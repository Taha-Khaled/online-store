import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import { renderWithI18n } from '../../helpers/i18n'

describe('OrderStatusBadge', () => {
  it('shows the friendly label', () => {
    render(<OrderStatusBadge status="Cancelled" />)
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
  })

  it('shows the label in Arabic for an Arabic visitor', () => {
    renderWithI18n(<OrderStatusBadge status="Pending" />, 'ar')
    expect(screen.getByText('مستني التأكيد')).toBeInTheDocument()
  })
})
