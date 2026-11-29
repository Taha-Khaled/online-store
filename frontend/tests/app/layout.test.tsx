import { http } from 'msw'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import RootLayout, { metadata } from '@/app/layout'
import { createCookieJar } from '../helpers/cookie-jar'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

vi.mock('next/font/google', () => ({ Geist: () => ({ variable: 'font-geist-test' }) }))
vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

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

  it('titles pages as "<page> | Store"', () => {
    expect(metadata.title).toEqual({ default: 'Store', template: '%s | Store' })
  })
})
