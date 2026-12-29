import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewProductPage, { generateMetadata } from '@/app/admin/products/new/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@/lib/admin/products/actions', () => ({ createProductAction: vi.fn(), updateProductAction: vi.fn() }))

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
})

describe('new product page (US2)', () => {
  it('shows the empty product form with the categories from the lookups', async () => {
    render(await NewProductPage())
    expect((await generateMetadata()).title).toBe('New product')
    expect(screen.getByRole('heading', { level: 1, name: 'New product' })).toBeInTheDocument()
    expect(screen.getByText(/New products start inactive/)).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'T-Shirts' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create product' })).toBeInTheDocument()
  })

  it('ends a session the API no longer accepts and comes back here', async () => {
    server.use(http.get('http://api.test/api/admin/lookups', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(NewProductPage())).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2Fnew')
  })
})

describe('new product page in Arabic', () => {
  it('shows the title, back link and intro in Arabic', async () => {
    jar.set('locale', 'ar')
    expect((await generateMetadata()).title).toBe('منتج جديد')
    renderWithI18n(await NewProductPage(), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'منتج جديد' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '→ المنتجات' })).toHaveAttribute('href', '/admin/products')
    expect(screen.getByText('المنتج الجديد بيبدأ مش متاح. ضيف أنواع وصور، وبعدين شغله.')).toBeInTheDocument()
  })
})
