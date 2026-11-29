import { describe, expect, it } from 'vitest'
import { friendlyMessage, GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'

describe('friendlyMessage', () => {
  it('never reveals whether an email exists on login', () => {
    expect(friendlyMessage('invalidCredentials')).toBe('Email or password is incorrect.')
  })

  it('has a message for an existing email on registration', () => {
    expect(friendlyMessage('emailAlreadyExists')).toBe('An account with this email already exists.')
  })

  it.each(['internalError', 'unexpected', 'somethingNew'])('falls back to the generic message for %s', (code) => {
    expect(friendlyMessage(code)).toBe(GENERIC_ERROR_MESSAGE)
  })
})
