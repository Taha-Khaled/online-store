import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginForm } from '@/components/auth/login-form'
import { ar } from '@/i18n/dictionaries/ar'
import { loginAction } from '@/lib/auth/actions'
import { addToGuestCart, clearGuestCart } from '@/lib/cart/guest-cart-store'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/auth/actions', () => ({ loginAction: vi.fn() }))

const action = vi.mocked(loginAction)

beforeEach(() => {
  action.mockReset()
  localStorage.clear()
  clearGuestCart()
})

async function fillAndSubmit(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText('Email'), email)
  if (password) await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('LoginForm', () => {
  it('checks the fields in the browser before calling the server', async () => {
    render(<LoginForm />)
    await fillAndSubmit('', '')
    expect(await screen.findByText('Email is required.')).toBeInTheDocument()
    expect(screen.getByText('Password is required.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Email is required.')
    expect(action).not.toHaveBeenCalled()
  })

  it('shows the field messages in Arabic for an Arabic visitor', async () => {
    renderWithI18n(<LoginForm />, 'ar')
    expect(screen.getByLabelText('الإيميل')).toBeInTheDocument()
    expect(screen.getByLabelText('الباسورد')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }))
    expect(await screen.findByText(ar.validation.emailRequired)).toBeInTheDocument()
    expect(screen.getByText(ar.validation.passwordRequired)).toBeInTheDocument()
    expect(action).not.toHaveBeenCalled()
  })

  it('sends the credentials and the returnUrl to the login action', async () => {
    action.mockResolvedValue(undefined as never)
    render(<LoginForm returnUrl="/account" />)
    await fillAndSubmit('customer@store.local', 'secret123')
    expect(action).toHaveBeenCalledWith({
      email: 'customer@store.local',
      password: 'secret123',
      returnUrl: '/account',
      guestCart: [],
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('sends the guest cart along so it can be merged (006 FR-019)', async () => {
    addToGuestCart({ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }, 5)
    action.mockResolvedValue(undefined as never)
    render(<LoginForm returnUrl="/checkout" />)
    await fillAndSubmit('customer@store.local', 'secret123')
    expect(action).toHaveBeenCalledWith(
      expect.objectContaining({ returnUrl: '/checkout', guestCart: [{ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }] }),
    )
  })

  it('shows the generic login error from the server (AC8)', async () => {
    action.mockResolvedValue({ ok: false, formError: 'Email or password is incorrect.' })
    render(<LoginForm />)
    await fillAndSubmit('customer@store.local', 'wrong')
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
  })

  it('shows server field errors on their fields', async () => {
    action.mockResolvedValue({ ok: false, fieldErrors: { password: 'Password is too long.' } })
    render(<LoginForm />)
    await fillAndSubmit('customer@store.local', 'secret123')
    expect(await screen.findByText('Password is too long.')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid')
  })

  it('clears an earlier form error on the next try', async () => {
    action.mockResolvedValueOnce({ ok: false, formError: 'Email or password is incorrect.' })
    action.mockResolvedValueOnce({ ok: false, fieldErrors: {} })
    render(<LoginForm />)
    await fillAndSubmit('customer@store.local', 'wrong')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('disables the button while logging in', async () => {
    let finish: (value: undefined) => void = () => undefined
    action.mockReturnValue(new Promise((resolve) => (finish = resolve as never)) as never)
    render(<LoginForm />)
    await fillAndSubmit('customer@store.local', 'secret123')
    expect(await screen.findByRole('button', { name: 'Logging in…' })).toBeDisabled()
    finish(undefined)
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeEnabled()
  })
})
