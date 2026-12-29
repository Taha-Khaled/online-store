import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LoginPage, { generateMetadata } from '@/app/(auth)/login/page'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'

vi.mock('@/lib/auth/actions', () => ({ loginAction: vi.fn() }))

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

async function renderLogin(params: Record<string, string | string[]> = {}, locale: 'en' | 'ar' = 'en') {
  renderWithI18n(await LoginPage({ searchParams: Promise.resolve(params) }), locale)
}

describe('login page', () => {
  it('shows the login form and a link to register', async () => {
    await renderLogin()
    expect((await generateMetadata()).title).toBe('Log in')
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

  it('is in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    await renderLogin({ returnUrl: '/account' }, 'ar')
    expect((await generateMetadata()).title).toBe('تسجيل الدخول')
    expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument()
    expect(screen.getByText('أول مرة هنا؟', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'اعمل حساب' })).toHaveAttribute('href', '/register?returnUrl=%2Faccount')
  })
})