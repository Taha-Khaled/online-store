import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import RootLayout, { metadata } from '@/app/layout'

vi.mock('next/font/google', () => ({ Geist: () => ({ variable: 'font-geist-test' }) }))

describe('root layout', () => {
  it('renders an English, left-to-right document with header, main content and footer', () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>Page body</p>
      </RootLayout>,
    )
    expect(html).toMatch(/^<html lang="en" dir="ltr" class="[^"]*font-geist-test/)
    expect(html).toMatch(/<header[\s\S]*<main[^>]*><p>Page body<\/p><\/main>[\s\S]*<footer/)
  })

  it('titles pages as "<page> | Store"', () => {
    expect(metadata.title).toEqual({ default: 'Store', template: '%s | Store' })
  })
})
