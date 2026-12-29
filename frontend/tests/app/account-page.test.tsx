import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AccountPage, { generateMetadata } from '@/app/account/page'
import { writeSession } from '@/lib/auth/cookies'
import { authResponse, customerUser } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const ME = 'http://api.test/api/auth/me'

beforeEach(() => {
  jar = createCookieJar()
})

describe('account page', () => {
  it('is in Arabic for an Arabic visitor, keeping the name and email as entered', async () => {
    jar.set('locale', 'ar')
    writeSession(jar, authResponse(customerUser))
    expect((await generateMetadata()).title).toBe('حسابي')
    renderWithI18n(await AccountPage(), 'ar')
    expect(screen.getByRole('heading', { name: 'حسابي' })).toBeInTheDocument()
    expect(screen.getByText('الاسم')).toBeInTheDocument()
    expect(screen.getByText('customer@store.local').tagName).toBe('BDI')
    expect(screen.getByRole('link', { name: 'طلباتي' })).toHaveAttribute('href', '/account/orders')
  })

  it("shows the customer's name and email from the API", async () => {
    writeSession(jar, authResponse(customerUser))
    render(await AccountPage())
    expect((await generateMetadata()).title).toBe('My account')
    expect(screen.getByRole('heading', { name: 'My account' })).toBeInTheDocument()
    expect(screen.getByText('Demo Customer')).toBeInTheDocument()
    expect(screen.getByText('customer@store.local')).toBeInTheDocument()
  })

  it('links to the orders (006 FR-033)', async () => {
    writeSession(jar, authResponse(customerUser))
    render(await AccountPage())
    expect(screen.getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/account/orders')
    expect(screen.queryByText('Your orders will appear here.')).not.toBeInTheDocument()
  })

  it('sends a visitor to login and back here afterwards', async () => {
    await expect(redirectTarget(AccountPage())).resolves.toBe('/login?returnUrl=%2Faccount')
  })

  it('ends a session the API no longer accepts through the session-ended handler', async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get(ME, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(AccountPage())).resolves.toBe('/auth/session-ended?returnUrl=%2Faccount')
  })

  it('lets other API errors reach the error page', async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get(ME, () => HttpResponse.error()))
    await expect(AccountPage()).rejects.toMatchObject({ code: 'networkError' })
  })
})
