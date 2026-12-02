import { http } from 'msw'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RootLayout, { metadata } from '@/app/layout'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { cartItem, RIBBED_TOP_WHITE_S } from '../fixtures/cart'
import { createCookieJar } from '../helpers/cookie-jar'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'
import { setServerCart } from '../msw/shopping'

vi.mock('next/font/google', () => ({ Geist: () => ({ variable: 'font-geist-test' }) }))
let jar = createCookieJar()
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@/lib/auth/actions', () => ({ logoutAction: vi.fn() }))

beforeEach(() => {
  jar = createCookieJar()
})

async function renderLayout() {
  const element = await RootLayout({ children: <p>Page body</p> })
  return renderToStaticMarkup(element)
}

describe('root layout', () => {
  it('renders an English, left-to-right document with header, main content and footer', async () => {
    const html = await renderLayout()
    expect(html).toMatch(/^<html lang="en" dir="ltr" class="[^"]*font-geist-test/)
    expect(html).toMatch(/<header[\s\S]*<main[^>]*><p>Page body<\/p><\/main>[\s\S]*<footer/)
  })

  it('loads the category tree into the header menu and the footer', async () => {
    const html = await renderLayout()
    expect(html).toContain('>Categories<')
    expect(html).toContain('href="/products?category=shoes-sneakers"')
    expect(html).toMatch(/<footer[\s\S]*href="\/products\?category=women"/)
  })

  it('still renders, with an empty menu, when the categories cannot be loaded', async () => {
    server.use(http.get('http://api.test/api/categories', () => apiError(500, 'internalError', 'Unexpected error.')))
    const html = await renderLayout()
    expect(html).toContain('<p>Page body</p>')
    expect(html).not.toContain('>Categories<')
    expect(html).not.toContain('category=')
  })

  it('shows log in and register to a visitor', async () => {
    const html = await renderLayout()
    expect(html).toContain('href="/login"')
    expect(html).not.toContain('Log out')
  })

  it("shows the logged-in user's name and log out, without any token in the page", async () => {
    const auth = authResponse(customerUser)
    writeSession(jar, auth)
    const html = await renderLayout()
    expect(html).toContain('Demo Customer')
    expect(html).toContain('Log out')
    expect(html).not.toContain(auth.accessToken)
    expect(html).not.toContain(auth.refreshToken)
  })

  it("shows a visitor the guest cart link (count filled in by the browser's guest cart)", async () => {
    const html = await renderLayout()
    expect(html).toContain('href="/cart"')
    expect(html).toContain('aria-label="Cart, 0 items"')
  })

  it("shows a customer the units in the server cart: one line ×2 → 2 (FR-007, FR-009)", async () => {
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    const html = await renderLayout()
    expect(html).toContain('href="/cart"')
    expect(html).toContain('aria-label="Cart, 2 items"')
  })

  it("still renders, with the cart link but no number, when the customer's cart cannot be read", async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get('http://api.test/api/cart', () => apiError(500, 'internalError', 'Unexpected error.')))
    const html = await renderLayout()
    expect(html).toContain('<p>Page body</p>')
    expect(html).toContain('aria-label="Cart"')
  })

  it('reads no server cart for a visitor', async () => {
    await renderLayout()
    expect(callCount('GET /api/cart')).toBe(0)
  })

  it('shows an admin no cart and reads none (FR-003)', async () => {
    writeSession(jar, authResponse(adminUser))
    const html = await renderLayout()
    expect(html).not.toContain('href="/cart"')
    expect(callCount('GET /api/cart')).toBe(0)
  })

  it('titles pages as "<page> | Store"', () => {
    expect(metadata.title).toEqual({ default: 'Store', template: '%s | Store' })
  })
})
