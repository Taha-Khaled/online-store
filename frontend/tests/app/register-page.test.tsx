import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import RegisterPage, { metadata } from '@/app/(auth)/register/page'

vi.mock('@/lib/auth/actions', () => ({ registerAction: vi.fn() }))

async function renderRegister(params: Record<string, string> = {}) {
  render(await RegisterPage({ searchParams: Promise.resolve(params) }))
}

describe('register page', () => {
  it('shows the registration form and a link to log in', async () => {
    await renderRegister()
    expect(metadata.title).toBe('Create an account')
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
  })

  it('keeps the returnUrl on the login link', async () => {
    await renderRegister({ returnUrl: '/account' })
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login?returnUrl=%2Faccount')
  })
})
