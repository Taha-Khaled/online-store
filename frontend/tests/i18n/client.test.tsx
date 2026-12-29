import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { I18nProvider, useI18n, useLocale, useT } from '@/i18n/client'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { renderWithI18n } from '../helpers/i18n'

function Probe() {
  const t = useT()
  const locale = useLocale()
  const { dir, money } = useI18n()
  return (
    <p>
      {locale}|{dir}|{t.header.cart}|{money(10)}
    </p>
  )
}

describe('I18nProvider', () => {
  it('gives Client Components the Arabic text, direction and formats', () => {
    render(
      <I18nProvider locale="ar" dictionary={ar}>
        <Probe />
      </I18nProvider>,
    )
    expect(screen.getByText(/^ar\|rtl\|السلة\|/)).toHaveTextContent('10.00')
  })

  it('falls back to English without a provider', () => {
    render(<Probe />)
    expect(screen.getByText(/^en\|ltr\|Cart\|EGP\s10\.00$/)).toBeInTheDocument()
  })

  it('renders through the test helper with the document direction set', () => {
    renderWithI18n(<Probe />, 'ar')
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(document.documentElement).toHaveAttribute('lang', 'ar')
    renderWithI18n(<Probe />)
    expect(document.documentElement).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText(new RegExp(`^en\\|ltr\\|${en.header.cart}`))).toBeInTheDocument()
  })
})
