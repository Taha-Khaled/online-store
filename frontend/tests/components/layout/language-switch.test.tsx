import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageSwitch } from '@/components/layout/language-switch'
import { renderWithI18n } from '../../helpers/i18n'

const refresh = vi.fn()
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh }),
}))

let transitionPending = false
const startTransition = vi.fn((callback: () => void) => callback())
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useTransition: () => [transitionPending, startTransition],
}))

const cookieWrites: string[] = []

beforeEach(() => {
  transitionPending = false
  startTransition.mockClear()
  refresh.mockReset()
  cookieWrites.length = 0
  document.cookie = 'locale=; Max-Age=0; Path=/'
  vi.restoreAllMocks()
})

/** Records what the component writes to document.cookie, still storing it. */
function spyOnCookie() {
  const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')!
  vi.spyOn(document, 'cookie', 'set').mockImplementation((value: string) => {
    cookieWrites.push(value)
    descriptor.set!.call(document, value)
  })
}

describe('LanguageSwitch', () => {
  it('offers Arabic, in Arabic, on an English page', () => {
    renderWithI18n(<LanguageSwitch />)
    const button = screen.getByRole('button', { name: 'العربية' })
    expect(button).toBeEnabled()
    expect(screen.getByText('العربية')).toHaveAttribute('lang', 'ar')
  })

  it('offers English, in English, on an Arabic page', () => {
    renderWithI18n(<LanguageSwitch />, 'ar')
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument()
    expect(screen.getByText('English')).toHaveAttribute('lang', 'en')
  })

  it('stores Arabic for a year on the whole site and renders the page again', async () => {
    spyOnCookie()
    renderWithI18n(<LanguageSwitch />)
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    expect(cookieWrites).toEqual(['locale=ar; Max-Age=31536000; Path=/; SameSite=Lax'])
    expect(document.cookie).toContain('locale=ar')
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('stores English when switching back', async () => {
    renderWithI18n(<LanguageSwitch />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(document.cookie).toContain('locale=en')
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('renders the page again inside a transition', async () => {
    renderWithI18n(<LanguageSwitch />)
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    expect(startTransition).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('shows it is busy, and cannot be pressed again, while the page renders again', () => {
    transitionPending = true
    renderWithI18n(<LanguageSwitch />)
    const button = screen.getByRole('button', { name: 'العربية' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })
})
