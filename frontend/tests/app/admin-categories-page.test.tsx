import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CategoriesPage, { generateMetadata } from '@/app/admin/categories/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@/lib/admin/categories/actions', () => ({
  createCategoryAction: vi.fn(),
  renameCategoryAction: vi.fn(),
  deleteCategoryAction: vi.fn(),
}))

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
})

describe('categories page (US4)', () => {
  it('shows the tree from the lookups and the create form', async () => {
    render(await CategoriesPage())
    expect((await generateMetadata()).title).toBe('Categories')
    expect(screen.getByRole('heading', { level: 1, name: 'Categories' })).toBeInTheDocument()
    const men = screen.getByRole('listitem', { name: 'Men' })
    expect(within(men).getByText('men')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Subcategories of Men' })).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual([
      'Shirts',
      'T-Shirts',
    ])
    expect(within(men).getByText('men-t-shirts')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'New category' })).toBeInTheDocument()
  })

  it('ends a session the API no longer accepts and comes back here', async () => {
    server.use(http.get('http://api.test/api/admin/lookups', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(CategoriesPage())).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin%2Fcategories')
  })
})

describe('categories page in Arabic', () => {
  it('shows the title and sections in Arabic', async () => {
    jar.set('locale', 'ar')
    expect((await generateMetadata()).title).toBe('الأقسام')
    renderWithI18n(await CategoriesPage(), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'الأقسام' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'قسم جديد' })).toBeInTheDocument()
  })
})
