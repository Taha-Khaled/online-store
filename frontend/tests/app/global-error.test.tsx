import { render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import GlobalError from '@/app/global-error'

afterEach(() => {
  document.cookie = 'locale=; max-age=0; path=/'
  vi.restoreAllMocks()
})

/**
 * Rendered in the browser, where the page reads the visitor's language itself. React treats <html>
 * as the document's own element, so its attributes land on document.documentElement.
 */
function renderInBrowser() {
  vi.spyOn(console, 'error').mockImplementation(() => {}) // <html> inside the test container
  render(<GlobalError error={new Error('layout failed')} retry={vi.fn()} />)
  return document.documentElement
}

describe('global error page', () => {
  it('renders its own document with the friendly message and a home link', () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error('layout failed')} retry={vi.fn()} />)
    expect(html).toMatch(/^<html lang="en" dir="ltr">/)
    expect(html).toContain('<title>Something went wrong | Store</title>')
    expect(html).toContain('Something went wrong')
    expect(html).toContain('href="/"')
    expect(html).not.toContain('layout failed')
  })

  it('is in Arabic, right to left, when the visitor chose Arabic', () => {
    document.cookie = 'locale=ar; path=/'
    const html = renderInBrowser()
    expect(html).toHaveAttribute('lang', 'ar')
    expect(html).toHaveAttribute('dir', 'rtl')
    expect(screen.getByRole('heading', { name: 'حصلت مشكلة' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'جرب تاني' })).toBeInTheDocument()
    expect(screen.queryByText(/layout failed/)).not.toBeInTheDocument()
  })

  it("follows the browser's languages when no choice is stored", () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ar-EG', 'en'])
    expect(renderInBrowser()).toHaveAttribute('dir', 'rtl')
  })

  it('stays in English for an English browser', () => {
    const html = renderInBrowser()
    expect(html).toHaveAttribute('lang', 'en')
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
  })
})
