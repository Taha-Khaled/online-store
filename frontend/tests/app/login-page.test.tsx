import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import LoginPage, { metadata } from '@/app/(auth)/login/page'

vi.mock('@/lib/auth/actions', () => ({ loginAction: vi.fn() }))

async function renderLogin(params: Record<string, string | string[]> = {}) {
  render(await LoginPage({ searchParams: Promise.resolve(params) }))
}

describe('login page', () => {
  it('shows the login form and a link to register', async () => {
    await renderLogin()
    expect(metadata.title).toBe('Log in')
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
  })

  it('keeps the returnUrl on the register link', async () => {
    await renderLogin({ returnUrl: ['/account?tab=1', '/ignored'] })
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/register?returnUrl=%2Faccount%3Ftab%3D1',
    )
  })
})
