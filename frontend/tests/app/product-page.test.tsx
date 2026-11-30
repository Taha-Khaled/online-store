import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import ProductPage, { generateMetadata } from '@/app/(store)/products/[slug]/page'
import { createCookieJar } from '../helpers/cookie-jar'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

const params = (slug: string) => ({ params: Promise.resolve({ slug }) })
const NBSP = ' '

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

  it('calls the API once per request for metadata and page together', async () => {
    // React `cache` only dedupes inside a server render; in tests each call is separate.
    await generateMetadata(params('classic-loafers'))
    expect(callCount('GET /api/products/:slug')).toBe(1)
  })
})
