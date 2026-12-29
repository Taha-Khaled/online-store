import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AccountMenu } from '@/components/layout/account-menu'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/auth/actions', () => ({ logoutAction: vi.fn() }))

describe('AccountMenu', () => {
  it('offers log in and register to a visitor', () => {
    render(<AccountMenu user={null} />)
    const nav = screen.getByRole('navigation', { name: 'Account' })
    expect(within(nav).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(within(nav).getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/register')
    expect(within(nav).queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
  })

  it("shows a customer's name linking to the account page, and a log-out button (AC8)", () => {
    render(<AccountMenu user={{ fullName: 'Demo Customer', role: 'Customer' }} />)
    expect(screen.getByRole('link', { name: 'Demo Customer' })).toHaveAttribute('href', '/account')
    expect(screen.getByRole('button', { name: 'Log out' })).toHaveAttribute('type', 'submit')
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
  })

  it("links an admin's name to the admin area", () => {
    render(<AccountMenu user={{ fullName: 'Store Admin', role: 'Admin' }} />)
    expect(screen.getByRole('link', { name: 'Store Admin' })).toHaveAttribute('href', '/admin')
  })

  it('speaks Arabic to an Arabic visitor', () => {
    renderWithI18n(<AccountMenu user={null} />, 'ar')
    const nav = screen.getByRole('navigation', { name: 'حسابي' })
    expect(within(nav).getByRole('link', { name: 'سجل دخول' })).toHaveAttribute('href', '/login')
    expect(within(nav).getByRole('link', { name: 'اعمل حساب' })).toHaveAttribute('href', '/register')
  })

  it('keeps the name as entered and offers log out in Arabic', () => {
    renderWithI18n(<AccountMenu user={{ fullName: 'Demo Customer', role: 'Customer' }} />, 'ar')
    expect(screen.getByText('Demo Customer').tagName).toBe('BDI')
    expect(screen.getByRole('button', { name: 'سجل خروج' })).toBeInTheDocument()
  })
})
