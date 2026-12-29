import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProductPage, { generateMetadata } from '@/app/(store)/products/[slug]/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { formatMoney } from '@/lib/format/money'
import { createCookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar = createCookieJar()
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

const params = (slug: string) => ({ params: Promise.resolve({ slug }) })
const NBSP = ' '

describe('product page in Arabic', () => {
  it('shows the Arabic price and labels, keeping product data as entered', async () => {
    jar.set('locale', 'ar')
    renderWithI18n(await ProductPage(params('classic-cotton-t-shirt')), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'Classic Cotton T-Shirt' }).firstElementChild?.tagName).toBe('BDI')
    expect(screen.getByText('Classic Cotton T-Shirt from the seed catalog.').tagName).toBe('BDI')
    expect(screen.getByText(formatMoney(350, 'ar'), { normalizer: (text) => text })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'مسار الصفحة' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'T-Shirts' })).toHaveAttribute('href', '/products?category=men-t-shirts')
    expect(screen.getByRole('button', { name: 'ضيف للسلة' })).toBeInTheDocument()
  })
})

describe('product page', () => {
  it('shows the product with its price, category and color picker', async () => {
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.getByRole('heading', { level: 1, name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
    expect(screen.getByText(/^EGP.350\.00$/).textContent).toBe(`EGP${NBSP}350.00`)
    expect(screen.getByText('Classic Cotton T-Shirt from the seed catalog.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'T-Shirts' })).toHaveAttribute('href', '/products?category=men-t-shirts')
    expect(screen.getByRole('group', { name: /^Color/ })).toBeInTheDocument()
  })

  it('loads images from the images host', async () => {
    render(await ProductPage(params('classic-cotton-t-shirt')))
    const src = decodeURIComponent(screen.getByRole('img', { name: 'Classic Cotton T-Shirt – Black' }).getAttribute('src') ?? '')
    expect(src).toContain('http://api.test/images/products/classic-cotton-t-shirt-black.jpg')
  })

  it('lets a visitor add to the guest cart (006)', async () => {
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument()
  })

  it('shows an admin no add-to-cart (006 AC 10)', async () => {
    writeSession(jar, authResponse(adminUser))
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.queryByRole('button', { name: 'Add to cart' })).not.toBeInTheDocument()
  })

  it('lets a customer add to the server cart (006 FR-006)', async () => {
    writeSession(jar, authResponse(customerUser))
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument()
  })

  it('shows the 404 page for an unknown or inactive product (AC6)', async () => {
    await expect(ProductPage(params('does-not-exist'))).rejects.toMatchObject({ digest: expect.stringContaining('404') })
  })

  it('lets other API errors reach the error page', async () => {
    server.use(http.get('http://api.test/api/products/:slug', () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(ProductPage(params('classic-cotton-t-shirt'))).rejects.toMatchObject({ code: 'internalError' })
  })
})

describe('product page metadata', () => {
  it('uses the product name as title and its description', async () => {
    await expect(generateMetadata(params('running-shoes'))).resolves.toEqual({
      title: 'Running Shoes',
      description: 'Running Shoes from the seed catalog.',
    })
  })

  it('is the 404 page for an unknown product', async () => {
    await expect(generateMetadata(params('does-not-exist'))).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    })
  })

  it('loads the product with a single API call for the metadata', async () => {
    await generateMetadata(params('classic-loafers'))
    expect(callCount('GET /api/products/:slug')).toBe(1)
  })
})
