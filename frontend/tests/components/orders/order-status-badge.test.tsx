import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'

describe('OrderStatusBadge', () => {
  it('shows the friendly label', () => {
    render(<OrderStatusBadge status="Cancelled" />)
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
  })
})
