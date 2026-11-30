import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import NotFound from '@/app/not-found'

describe('not-found page', () => {
  it('says the page was not found and offers ways back', () => {
    render(<NotFound />)
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })
})
