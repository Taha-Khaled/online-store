import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NotAllowedPage, { generateMetadata } from '@/app/not-allowed/page'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

describe('not-allowed page', () => {
  it('explains the user has no access and links home', async () => {
    renderWithI18n(await NotAllowedPage())
    expect((await generateMetadata()).title).toBe('Not allowed')
    expect(screen.getByRole('heading', { name: 'Not allowed' })).toBeInTheDocument()
    expect(screen.getByText("You don't have access to this page.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })

  it('is in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    renderWithI18n(await NotAllowedPage(), 'ar')
    expect((await generateMetadata()).title).toBe('مش مسموح')
    expect(screen.getByRole('heading', { name: 'مش مسموح' })).toBeInTheDocument()
    expect(screen.getByText('مش مسموحلك تفتح الصفحة دي.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ارجع للصفحة الرئيسية' })).toHaveAttribute('href', '/')
  })
})
