// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { writeSession } from '@/lib/auth/cookies'
import { getSession } from '@/lib/auth/session'
import { adminUser, authResponse, customerUser } from '../../fixtures/auth'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

describe('getSession', () => {
  it('returns null for a visitor', async () => {
    await expect(getSession()).resolves.toBeNull()
  })

  it('returns the user of a full session', async () => {
    writeSession(jar, authResponse(customerUser))
    await expect(getSession()).resolves.toEqual({ user: customerUser })
  })

  it('keeps the session while only the access token is missing (the proxy renews it)', async () => {
    writeSession(jar, authResponse(adminUser))
    jar.delete('store_at')
    await expect(getSession()).resolves.toEqual({ user: adminUser })
  })

  it('returns null without a refresh token, even if a user cookie is left', async () => {
    writeSession(jar, authResponse(customerUser))
    jar.delete('store_rt')
    await expect(getSession()).resolves.toBeNull()
  })

  it('returns null when the user cookie is unreadable', async () => {
    jar = createCookieJar({ store_rt: 'refresh-2', store_user: 'garbage' })
    await expect(getSession()).resolves.toBeNull()
  })
})
