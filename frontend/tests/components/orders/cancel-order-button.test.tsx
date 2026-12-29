import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CancelOrderButton } from '@/components/orders/cancel-order-button'
import { cancelOrderAction } from '@/lib/orders/actions'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/orders/actions', () => ({ cancelOrderAction: vi.fn() }))

const action = vi.mocked(cancelOrderAction)

async function confirmCancel() {
  await userEvent.click(screen.getByRole('button', { name: 'Cancel order' }))
  await userEvent.click(within(screen.getByRole('alertdialog', { name: 'Cancel order ORD-0009?' })).getByRole('button', { name: 'Cancel order' }))
}

beforeEach(() => action.mockReset())

describe('CancelOrderButton (FR-031)', () => {
  it('cancels the order once, after the customer confirms (AC 9)', async () => {
    action.mockResolvedValue({ ok: true })
    render(<CancelOrderButton orderId={9} orderNumber="ORD-0009" canCancel />)
    await confirmCancel()
    expect(action).toHaveBeenCalledOnce()
    expect(action).toHaveBeenCalledWith({ orderId: 9 })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does nothing when the customer keeps the order', async () => {
    render(<CancelOrderButton orderId={9} orderNumber="ORD-0009" canCancel />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel order' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep order' }))
    expect(action).not.toHaveBeenCalled()
  })

  it('is not offered when the order cannot be cancelled', () => {
    render(<CancelOrderButton orderId={6} orderNumber="ORD-0006" canCancel={false} />)
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })

  it('keeps its message after the refreshed page no longer offers cancelling', async () => {
    action.mockResolvedValue({ ok: false, message: 'This order can no longer be cancelled.' })
    const { rerender } = render(<CancelOrderButton orderId={9} orderNumber="ORD-0009" canCancel />)
    await confirmCancel()
    expect(await screen.findByRole('alert')).toHaveTextContent('This order can no longer be cancelled.')
    rerender(<CancelOrderButton orderId={9} orderNumber="ORD-0009" canCancel={false} />)
    expect(screen.getByRole('alert')).toHaveTextContent('This order can no longer be cancelled.')
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })

  it('disables the button while cancelling', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    action.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<CancelOrderButton orderId={9} orderNumber="ORD-0009" canCancel />)
    await confirmCancel()
    expect(screen.getByRole('button', { name: 'Cancelling…' })).toBeDisabled()
    finish({ ok: true })
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Cancel order' })).toBeEnabled())
  })

  it('asks in Arabic for an Arabic visitor, keeping the order number as is', async () => {
    renderWithI18n(<CancelOrderButton orderId={9} orderNumber="ORD-0009" canCancel />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'الغي الطلب' }))
    const dialog = screen.getByRole('alertdialog', { name: 'تلغي الطلب ORD-0009؟' })
    expect(dialog).toHaveTextContent('مش هتقدر ترجع فيها.')
    expect(within(dialog).getByText('ORD-0009').tagName).toBe('BDI')
    await userEvent.click(within(dialog).getByRole('button', { name: 'سيب الطلب' }))
    expect(action).not.toHaveBeenCalled()
  })
})
