import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StatusButtons } from '@/components/admin/orders/status-buttons'
import { changeOrderStatusAction } from '@/lib/admin/orders/actions'
import type { OrderStatus } from '@/lib/api/types'
import { ALLOWED_NEXT } from '../../../fixtures/admin'

vi.mock('@/lib/admin/orders/actions', () => ({ changeOrderStatusAction: vi.fn() }))

const action = vi.mocked(changeOrderStatusAction)
const STALE = 'This order changed since you opened it. Its current status is shown.'

const renderFor = (status: OrderStatus) =>
  render(<StatusButtons orderId={8} orderNumber="ORD-0008" allowedNextStatuses={ALLOWED_NEXT[status]} />)

const buttonNames = () =>
  within(screen.getByRole('region', { name: 'Actions' }))
    .queryAllByRole('button')
    .map((button) => button.textContent)

beforeEach(() => action.mockReset())

describe('StatusButtons (research R9, SC-007)', () => {
  it.each([
    ['Pending', ['Confirm', 'Cancel']],
    ['Confirmed', ['Ship', 'Cancel']],
    ['Shipped', ['Deliver']],
  ] as const)('offers only the allowed next steps for a %s order', (status, names) => {
    renderFor(status)
    expect(buttonNames()).toEqual(names)
  })

  it.each(['Delivered', 'Cancelled'] as const)('offers nothing for a %s order', (status) => {
    renderFor(status)
    expect(buttonNames()).toEqual([])
    expect(screen.getByText('No further status changes are possible.')).toBeInTheDocument()
  })

  it.each([
    ['Pending', 'Confirm', 'Confirmed'],
    ['Confirmed', 'Ship', 'Shipped'],
    ['Shipped', 'Deliver', 'Delivered'],
  ] as const)('moves a %s order on with %s at once', async (status, label, next) => {
    action.mockResolvedValue({ ok: true, notice: `The order is now ${next}.` })
    renderFor(status)
    await userEvent.click(screen.getByRole('button', { name: label }))
    expect(action).toHaveBeenCalledWith({ orderId: 8, status: next })
    expect(await screen.findByRole('status')).toHaveTextContent(`The order is now ${next}.`)
  })

  it('asks before cancelling and says the items go back to stock', async () => {
    action.mockResolvedValue({ ok: true, notice: 'The order is now Cancelled.' })
    renderFor('Confirmed')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Cancel this order?' })
    expect(dialog).toHaveTextContent('Cancel order ORD-0008? The items go back to stock.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    expect(action).toHaveBeenCalledWith({ orderId: 8, status: 'Cancelled' })
    expect(await screen.findByRole('status')).toHaveTextContent('The order is now Cancelled.')
  })

  it('changes nothing when the admin keeps the order', async () => {
    renderFor('Pending')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep order' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(action).not.toHaveBeenCalled()
  })

  it.each([STALE, 'Please try again.', 'This order no longer exists.'])('shows the failure "%s"', async (message) => {
    action.mockResolvedValue({ ok: false, message })
    renderFor('Pending')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('keeps the message when the page refreshes with the current status', async () => {
    action.mockResolvedValue({ ok: false, message: STALE })
    const { rerender } = renderFor('Pending')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await screen.findByRole('alert')
    rerender(<StatusButtons orderId={8} orderNumber="ORD-0008" allowedNextStatuses={ALLOWED_NEXT.Confirmed} />)
    expect(screen.getByRole('alert')).toHaveTextContent(STALE)
    expect(buttonNames()).toEqual(['Ship', 'Cancel'])
  })

  it('shows no message for a success without a notice', async () => {
    action.mockResolvedValue({ ok: true })
    renderFor('Shipped')
    await userEvent.click(screen.getByRole('button', { name: 'Deliver' }))
    expect(action).toHaveBeenCalledOnce()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
