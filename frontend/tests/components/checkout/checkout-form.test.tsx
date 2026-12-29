import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CheckoutForm } from '@/components/checkout/checkout-form'
import { ar } from '@/i18n/dictionaries/ar'
import { placeOrderAction } from '@/lib/orders/actions'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/orders/actions', () => ({ placeOrderAction: vi.fn() }))

const action = vi.mocked(placeOrderAction)
const field = (label: string) => screen.getByLabelText(label)
const placeOrder = () => screen.getByRole('button', { name: /Place order|Placing your order/ })

async function fillValid() {
  await userEvent.type(field('Phone'), '+201000000002')
  await userEvent.type(field('City'), 'Cairo')
  await userEvent.type(field('Address'), '12 Tahrir Street')
}

beforeEach(() => action.mockReset())

describe('CheckoutForm', () => {
  it('prefills only the full name and says payment is cash on delivery', () => {
    render(<CheckoutForm defaultName="Demo Customer" />)
    expect(field('Full name')).toHaveValue('Demo Customer')
    expect(field('Phone')).toHaveValue('')
    expect(field('City')).toHaveValue('')
    expect(screen.getByText('Payment: cash on delivery. You pay when your order arrives.')).toBeInTheDocument()
  })

  it('checks each field in the browser before sending anything (US3-6)', async () => {
    render(<CheckoutForm defaultName="" />)
    await userEvent.type(field('Phone'), '0100abc')
    await userEvent.click(placeOrder())
    expect(await screen.findByText('Full name is required.')).toBeInTheDocument()
    expect(screen.getByText('Use digits only, with an optional leading +.')).toBeInTheDocument()
    expect(screen.getByText('City is required.')).toBeInTheDocument()
    expect(screen.getByText('Address is required.')).toBeInTheDocument()
    expect(field('City')).toHaveAttribute('aria-invalid', 'true')
    expect(action).not.toHaveBeenCalled()
  })

  it('shows the field messages in Arabic for an Arabic visitor', async () => {
    renderWithI18n(<CheckoutForm defaultName="" />, 'ar')
    expect(screen.getByRole('form', { name: 'بيانات الشحن' })).toBeInTheDocument()
    expect(field('المدينة')).toBeInTheDocument()
    expect(field('العنوان')).toBeInTheDocument()
    expect(field('ملاحظات (اختياري)')).toBeInTheDocument()
    expect(screen.getByText('الدفع: كاش عند الاستلام. هتدفع لما طلبك يوصل.')).toBeInTheDocument()
    await userEvent.type(field('رقم الموبايل'), '0100abc')
    await userEvent.click(screen.getByRole('button', { name: 'أكد الطلب' }))
    expect(await screen.findByText(ar.validation.fullNameRequired)).toBeInTheDocument()
    expect(screen.getByText(ar.validation.phoneFormat)).toBeInTheDocument()
    expect(screen.getByText(ar.validation.cityRequired)).toBeInTheDocument()
    expect(screen.getByText(ar.validation.addressRequired)).toBeInTheDocument()
    expect(action).not.toHaveBeenCalled()
  })

  it('sends the details to the place-order action', async () => {
    action.mockResolvedValue(undefined as never)
    render(<CheckoutForm defaultName="Demo Customer" />)
    await fillValid()
    await userEvent.type(field('Notes (optional)'), 'Ring twice')
    await userEvent.click(placeOrder())
    expect(action).toHaveBeenCalledWith({
      shippingName: 'Demo Customer',
      shippingPhone: '+201000000002',
      city: 'Cairo',
      addressLine: '12 Tahrir Street',
      notes: 'Ring twice',
    })
  })

  it('sends one order for a double click, and disables the button while it runs (US3-7)', async () => {
    let finish: (value: never) => void = () => {}
    action.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<CheckoutForm defaultName="Demo Customer" />)
    await fillValid()
    await userEvent.dblClick(placeOrder())
    expect(await screen.findByRole('button', { name: 'Placing your order…' })).toBeDisabled()
    expect(action).toHaveBeenCalledOnce()
    finish(undefined as never)
    await vi.waitFor(() => expect(placeOrder()).toBeEnabled())
  })

  it('lists the changed items and keeps what was typed (AC 7)', async () => {
    action.mockResolvedValue({
      ok: false,
      changedItems: [{ name: 'Linen Summer Shirt', colorName: 'Beige', sizeName: 'M', status: 'outOfStock', maxQuantity: 0 }],
    })
    render(<CheckoutForm defaultName="Demo Customer" />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(await screen.findByRole('alert')).toHaveTextContent('Linen Summer Shirt (Beige / M) — out of stock')
    expect(field('City')).toHaveValue('Cairo')
  })

  it('asks to try again after a conflict, keeping what was typed (US3-8)', async () => {
    action.mockResolvedValue({ ok: false, formError: 'Please try again.' })
    render(<CheckoutForm defaultName="Demo Customer" />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(await screen.findByRole('alert')).toHaveTextContent('Please try again.')
    expect(field('Address')).toHaveValue('12 Tahrir Street')
  })

  it("puts the server's field errors on their fields", async () => {
    action.mockResolvedValue({ ok: false, fieldErrors: { city: 'City is too short.' } })
    render(<CheckoutForm defaultName="Demo Customer" />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(await screen.findByText('City is too short.')).toBeInTheDocument()
    expect(field('City')).toHaveAccessibleDescription('City is too short.')
  })

  it('clears the previous result when the order is sent again', async () => {
    action.mockResolvedValueOnce({ ok: false, formError: 'Please try again.' }).mockResolvedValueOnce(undefined as never)
    render(<CheckoutForm defaultName="Demo Customer" />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(placeOrder())
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(action).toHaveBeenCalledTimes(2)
  })
})
