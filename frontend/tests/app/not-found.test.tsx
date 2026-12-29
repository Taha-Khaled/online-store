import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NotFound from '@/app/not-found'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

describe('not-found page', () => {
  it('says the page was not found and offers ways back', async () => {
    renderWithI18n(await NotFound())
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })

  it('is in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    renderWithI18n(await NotFound(), 'ar')
    expect(screen.getByRole('heading', { name: 'الصفحة مش موجودة' })).toBeInTheDocument()
    expect(screen.getByText('مقدرناش نلاقي الصفحة اللي بتدور عليها.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'اتفرج على المنتجات' })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: 'ارجع للصفحة الرئيسية' })).toHaveAttribute('href', '/')
  })
})
