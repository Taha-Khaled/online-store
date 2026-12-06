import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EditProductPage, { metadata } from '@/app/admin/products/[id]/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { redirectTarget } from '../helpers/redirect'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@/lib/admin/products/actions', () => ({
  createProductAction: vi.fn(),
  updateProductAction: vi.fn(),
  setProductStatusAction: vi.fn(),
}))

const page = (id: string) => EditProductPage({ params: Promise.resolve({ id }) })

async function notFoundDigest(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({ digest: expect.stringContaining('404') })
}

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
})

describe('edit product page (US2)', () => {
  it('shows the status and the details form filled with the current values', async () => {
    render(await page('1'))
    expect(metadata.title).toBe('Edit product')
    expect(screen.getByRole('heading', { level: 1, name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
    expect(screen.getByText('Men → T-Shirts · /products/classic-cotton-t-shirt')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Status' })).toHaveTextContent('Active')
    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeInTheDocument()
    expect(screen.getByLabelText('Slug (optional)')).toHaveValue('classic-cotton-t-shirt')
    expect(screen.getByLabelText('Category')).toHaveValue('4')
    expect(screen.getByLabelText('Featured')).toBeChecked()
    expect(screen.getByRole('button', { name: 'Save details' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Variants' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Stock for Black / L' })).toHaveValue(10)
    expect(screen.getByRole('option', { name: 'Navy' })).toBeInTheDocument()
  })

  it.each(['abc', '0', '-1', '2147483648'])('shows 404 for the malformed id %j without calling the API', async (id) => {
    await notFoundDigest(page(id))
    expect(callCount('GET /api/admin/products/:id')).toBe(0)
  })

  it('shows 404 for an unknown product', async () => {
    await notFoundDigest(page('12345'))
  })

  it('ends a session the API no longer accepts and comes back to the product', async () => {
    server.use(http.get('http://api.test/api/admin/products/:id', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page('1'))).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F1')
  })
})
