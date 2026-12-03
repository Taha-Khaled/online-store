import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminPage, { metadata } from '@/app/admin/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { redirectTarget } from '../helpers/redirect'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

describe('admin page (placeholder)', () => {
  it('welcomes an admin', async () => {
    writeSession(jar, authResponse(adminUser))
    render(await AdminPage())
    expect(metadata.title).toBe('Admin')
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByText(/Welcome, Store Admin\./)).toBeInTheDocument()
  })

  it('sends a visitor to login, even without the proxy', async () => {
    await expect(redirectTarget(AdminPage())).resolves.toBe('/login?returnUrl=%2Fadmin')
  })

  it('never renders for a customer, even without the proxy', async () => {
    writeSession(jar, authResponse(customerUser))
    await expect(redirectTarget(AdminPage())).resolves.toBe('/not-allowed')
  })
})
