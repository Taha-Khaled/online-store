import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminLayout from '@/app/admin/layout'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/admin/products',
}))

const layout = () => AdminLayout({ children: <p>Page body</p> })

beforeEach(() => {
  jar = createCookieJar()
})

describe('admin layout (FR-001, FR-002)', () => {
  it('shows an admin the "Admin area" heading, the navigation and the page', async () => {
    writeSession(jar, authResponse(adminUser))
    render(await layout())
    expect(screen.getByRole('heading', { name: 'Admin area' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Admin' })
    expect(within(nav).getByRole('link', { name: 'Products' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('Page body')).toBeInTheDocument()
  })

  it('shows the heading and navigation in Arabic', async () => {
    writeSession(jar, authResponse(adminUser))
    jar.set('locale', 'ar')
    renderWithI18n(await layout(), 'ar')
    expect(screen.getByRole('heading', { name: 'لوحة التحكم' })).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'لوحة التحكم' })).getByRole('link', { name: 'المنتجات' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('sends a visitor to login, even without the proxy', async () => {
    await expect(redirectTarget(layout())).resolves.toBe('/login?returnUrl=%2Fadmin')
  })

  it('never renders for a customer, even without the proxy', async () => {
    writeSession(jar, authResponse(customerUser))
    await expect(redirectTarget(layout())).resolves.toBe('/not-allowed')
  })
})
