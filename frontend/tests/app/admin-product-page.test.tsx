import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EditProductPage, { generateMetadata } from '@/app/admin/products/[id]/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminImage, adminProduct } from '../fixtures/admin'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { setAdminProducts } from '../msw/admin'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn() }),
}))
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
    expect((await generateMetadata()).title).toBe('Edit product')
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

  it('shows the images by color with absolute addresses, and uploads only in the variant colors (US3)', async () => {
    render(await page('1'))
    const images = screen.getByRole('region', { name: 'Images' })
    const card = within(images).getByRole('listitem', { name: 'Black image 1' })
    expect(within(card).getByText('Main')).toBeInTheDocument()
    expect(within(card).getByRole('img')).toHaveAttribute('alt', 'Classic Cotton T-Shirt – Black')
    expect(decodeURIComponent(within(card).getByRole('img').getAttribute('src')!)).toContain('/images/products/classic-cotton-t-shirt-black.jpg')
    const upload = within(images).getByRole('form', { name: 'Upload an image' })
    expect(within(within(upload).getByLabelText('Color')).getAllByRole('option').map((o) => o.textContent)).toEqual(['No color', 'Black'])
  })

  it('names an image without a color after the product alone', async () => {
    setAdminProducts([adminProduct({ images: [adminImage({ id: 22, colorId: null, colorName: null })] })])
    render(await page('1'))
    const card = screen.getByRole('listitem', { name: 'No color image 1' })
    expect(within(card).getByRole('img')).toHaveAttribute('alt', 'Classic Cotton T-Shirt')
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

describe('edit product page in Arabic', () => {
  it('shows the title and sections in Arabic, keeping product data as entered', async () => {
    jar.set('locale', 'ar')
    expect((await generateMetadata()).title).toBe('تعديل المنتج')
    renderWithI18n(await page('1'), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'Classic Cotton T-Shirt' }).firstElementChild?.tagName).toBe('BDI')
    expect(screen.getByRole('link', { name: '→ المنتجات' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'البيانات' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'الأنواع' })).toBeInTheDocument()
    expect(screen.getByText(/Men → T-Shirts/).tagName).toBe('BDI')
  })
})
