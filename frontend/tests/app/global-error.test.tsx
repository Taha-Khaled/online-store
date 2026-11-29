import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import GlobalError from '@/app/global-error'

describe('global error page', () => {
  it('renders its own document with the friendly message and a home link', () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error('layout failed')} retry={vi.fn()} />)
    expect(html).toMatch(/^<html lang="en" dir="ltr">/)
    expect(html).toContain('<title>Something went wrong | Store</title>')
    expect(html).toContain('Something went wrong')
    expect(html).toContain('href="/"')
    expect(html).not.toContain('layout failed')
  })
})
