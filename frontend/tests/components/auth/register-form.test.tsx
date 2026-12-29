import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RegisterForm } from '@/components/auth/register-form'
import { ar } from '@/i18n/dictionaries/ar'
import { registerAction } from '@/lib/auth/actions'
import { addToGuestCart, clearGuestCart } from '@/lib/cart/guest-cart-store'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/auth/actions', () => ({ registerAction: vi.fn() }))

const action = vi.mocked(registerAction)

beforeEach(() => {
  action.mockReset()
  localStorage.clear()
  clearGuestCart()
})

const details = { fullName: 'New Person', email: 'customer@store.local', phone: '+20100', password: 'abc12345' }

async function fill(values: Partial<typeof details> = details) {
  if (values.fullName) await userEvent.type(screen.getByLabelText('Full name'), values.fullName)
  if (values.email) await userEvent.type(screen.getByLabelText('Email'), values.email)
  if (values.phone) await userEvent.type(screen.getByLabelText('Phone'), values.phone)
  if (values.password) await userEvent.type(screen.getByLabelText('Password'), values.password)
}

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create account' }))

describe('RegisterForm', () => {
  it('shows each problem on its field before anything is sent', async () => {
    render(<RegisterForm />)
    await fill({ fullName: 'A', email: 'nope', phone: '20a', password: 'abcdefgh' })
    await submit()
    expect(await screen.findByText('Full name must be at least 2 characters.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Use digits only, with an optional leading +.')).toBeInTheDocument()
    expect(screen.getByText('Password must contain at least one digit.')).toBeInTheDocument()
    expect(action).not.toHaveBeenCalled()
  })

  it('shows each problem in Arabic for an Arabic visitor', async () => {
    renderWithI18n(<RegisterForm />, 'ar')
    await userEvent.type(screen.getByLabelText('الاسم بالكامل'), 'A')
    await userEvent.type(screen.getByLabelText('الإيميل'), 'nope')
    await userEvent.type(screen.getByLabelText('رقم الموبايل'), '20a')
    await userEvent.type(screen.getByLabelText('الباسورد'), 'abcdefgh')
    expect(screen.getByText('8 حروف على الأقل، فيها حرف ورقم.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'اعمل الحساب' }))
    expect(await screen.findByText(ar.validation.fullNameMin)).toBeInTheDocument()
    expect(screen.getByText(ar.validation.emailFormat)).toBeInTheDocument()
    expect(screen.getByText(ar.validation.phoneFormat)).toBeInTheDocument()
    expect(screen.getByText(ar.validation.passwordDigit)).toBeInTheDocument()
    expect(action).not.toHaveBeenCalled()
  })

  it('sends the details and the returnUrl to the register action', async () => {
    action.mockResolvedValue(undefined as never)
    render(<RegisterForm returnUrl="/account" />)
    await fill()
    await submit()
    expect(action).toHaveBeenCalledWith({ ...details, returnUrl: '/account', guestCart: [] })
  })

  it('sends the guest cart along so it can be merged (006 FR-019)', async () => {
    addToGuestCart({ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }, 5)
    action.mockResolvedValue(undefined as never)
    render(<RegisterForm />)
    await fill()
    await submit()
    expect(action).toHaveBeenCalledWith(expect.objectContaining({ guestCart: [{ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }] }))
  })

  it('shows an existing email on the email field and keeps the other values (AC7)', async () => {
    action.mockResolvedValue({ ok: false, fieldErrors: { email: 'An account with this email already exists.' } })
    render(<RegisterForm />)
    await fill()
    await submit()
    expect(await screen.findByText('An account with this email already exists.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('An account with this email already exists.')
    expect(screen.getByLabelText('Full name')).toHaveValue('New Person')
    expect(screen.getByLabelText('Phone')).toHaveValue('+20100')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a form-level message from the server', async () => {
    action.mockResolvedValue({ ok: false, formError: "We can't reach the store right now. Please try again in a moment." })
    render(<RegisterForm />)
    await fill()
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent("We can't reach the store right now.")
  })

  it('uses the right input types for phone and password managers', () => {
    render(<RegisterForm />)
    expect(screen.getByLabelText('Phone')).toHaveAttribute('type', 'tel')
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password')
  })
})
