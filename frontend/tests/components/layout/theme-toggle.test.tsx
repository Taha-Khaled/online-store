import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { renderWithI18n } from '../../helpers/i18n'

const cookieWrites: string[] = []

beforeEach(() => {
  cookieWrites.length = 0
  vi.spyOn(document, 'cookie', 'set').mockImplementation((value: string) => {
    cookieWrites.push(value)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  document.documentElement.className = ''
})

const toggle = () => screen.getByRole('button')

describe('ThemeToggle', () => {
  it('offers the dark theme on a light page and switches at once, remembering it', async () => {
    renderWithI18n(<ThemeToggle />)
    expect(toggle()).toHaveAccessibleName('Switch to dark theme')
    expect(toggle()).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(toggle())

    expect(document.documentElement).toHaveClass('dark')
    expect(cookieWrites).toEqual(['theme=dark; Max-Age=31536000; Path=/; SameSite=Lax'])
    expect(toggle()).toHaveAccessibleName('Switch to light theme')
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')
  })

  it('starts dark when the page is already dark and switches back to light', async () => {
    document.documentElement.classList.add('dark')
    renderWithI18n(<ThemeToggle />)
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(toggle())

    expect(document.documentElement).not.toHaveClass('dark')
    expect(cookieWrites).toEqual(['theme=light; Max-Age=31536000; Path=/; SameSite=Lax'])
    expect(toggle()).toHaveAccessibleName('Switch to dark theme')
  })

  it('follows a change to the page class made elsewhere', async () => {
    renderWithI18n(<ThemeToggle />)
    await act(async () => {
      document.documentElement.classList.add('dark')
      // MutationObserver callbacks run as a microtask.
      await Promise.resolve()
    })
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')
  })

  it('names the action in Arabic', async () => {
    renderWithI18n(<ThemeToggle />, 'ar')
    expect(toggle()).toHaveAccessibleName('شغل الوضع الغامق')
    await userEvent.click(toggle())
    expect(toggle()).toHaveAccessibleName('شغل الوضع الفاتح')
  })
})
