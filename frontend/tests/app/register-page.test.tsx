import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RegisterPage, { generateMetadata } from '@/app/(auth)/register/page'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'

vi.mock('@/lib/auth/actions', () => ({ registerAction: vi.fn() }))

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

async function renderRegister(params: Record<string, string> = {}, locale: 'en' | 'ar' = 'en') {
  renderWithI18n(await RegisterPage({ searchParams: Promise.resolve(params) }), locale)
}

describe('register page', () => {
  it('shows the registration form and a link to log in', async () => {
    await renderRegister()
    expect((await generateMetadata()).title).toBe('Create an account')
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
  })

  it('keeps the returnUrl on the login link', async () => {
    await renderRegister({ returnUrl: '/account' })
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login?returnUrl=%2Faccount')
  })

  it('is in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    await renderRegister({}, 'ar')
    expect((await generateMetadata()).title).toBe('اعمل حساب')
    expect(screen.getByRole('heading', { name: 'اعمل حساب' })).toBeInTheDocument()
    expect(screen.getByLabelText('الاسم بالكامل')).toBeInTheDocument()
    expect(screen.getByText('عندك حساب؟', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تسجيل الدخول' })).toHaveAttribute('href', '/login')
  })
})