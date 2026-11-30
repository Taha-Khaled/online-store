import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import NotAllowedPage, { metadata } from '@/app/not-allowed/page'

describe('not-allowed page', () => {
  it('explains the user has no access and links home', () => {
    render(<NotAllowedPage />)
    expect(metadata.title).toBe('Not allowed')
    expect(screen.getByRole('heading', { name: 'Not allowed' })).toBeInTheDocument()
    expect(screen.getByText("You don't have access to this page.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })
})
