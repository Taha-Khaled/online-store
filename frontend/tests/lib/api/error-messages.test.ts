import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { friendlyMessage, GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'

describe('friendlyMessage', () => {
  it('never reveals whether an email exists on login', () => {
    expect(friendlyMessage('invalidCredentials')).toBe('Email or password is incorrect.')
  })

  it('has a message for an existing email on registration', () => {
    expect(friendlyMessage('emailAlreadyExists')).toBe('An account with this email already exists.')
  })

  it.each([
    ['cartEmpty', 'Your cart is empty.'],
    ['maxQuantityExceeded', 'You can buy at most 5 of each item.'],
    ['cartItemNotFound', 'This item is no longer in your cart.'],
    ['variantNotFound', 'This item is no longer available.'],
    ['orderNotFound', "We couldn't find that order."],
    ['insufficientStock', 'There is not enough stock for this item.'],
    ['cartFull', 'Your cart is full (30 different items).'],
    ['cartChanged', 'Some items in your cart changed.'],
    ['checkoutConflict', 'Please try again.'],
    ['orderCannotBeCancelled', 'This order can no longer be cancelled.'],
    ['orderConflict', 'Please try again.'],
  ])('has a shopping message for %s', (code, message) => {
    expect(friendlyMessage(code)).toBe(message)
  })

  it.each([
    ['slugAlreadyExists', 'This slug is already in use.'],
    ['productNotReady', 'Add at least one variant and one image before activating.'],
    ['variantAlreadyExists', 'This product already has that color and size.'],
    ['stockChanged', 'The stock changed since you opened this page.'],
    ['variantInUse', "This variant has been ordered, so it can't be deleted."],
    ['invalidImage', 'This file is not a JPEG, PNG or WebP image.'],
    ['imageNotFound', 'This image no longer exists.'],
    ['imageConflict', 'Please try again.'],
    ['categoryInUse', "This category still has products or subcategories, so it can't be deleted."],
    ['invalidStatusTransition', 'This order changed since you opened it.'],
  ])('has an admin message for %s', (code, message) => {
    expect(friendlyMessage(code)).toBe(message)
  })

  it.each(['internalError', 'unexpected', 'somethingNew'])('falls back to the generic message for %s', (code) => {
    expect(friendlyMessage(code)).toBe(GENERIC_ERROR_MESSAGE)
  })

  it('is the English generic message', () => {
    expect(GENERIC_ERROR_MESSAGE).toBe('Something went wrong. Please try again.')
  })

  it.each(['toString', 'constructor', '__proto__', 'hasOwnProperty'])('never reads inherited properties: %s → generic', (code) => {
    expect(friendlyMessage(code)).toBe(GENERIC_ERROR_MESSAGE)
    expect(friendlyMessage(code, ar.errors)).toBe(ar.errors.generic)
  })

  it('never returns text sent by the server as the code', () => {
    const serverText = 'SqlException: Timeout expired at Store.API'
    expect(friendlyMessage(serverText)).toBe(GENERIC_ERROR_MESSAGE)
    expect(friendlyMessage(serverText, ar.errors)).toBe(ar.errors.generic)
  })
})

describe('friendlyMessage in Arabic', () => {
  const codes = Object.keys(en.errors).filter((code) => code !== 'generic') as (keyof typeof en.errors)[]

  it.each(codes)('has an Arabic message for %s, different from the English one', (code) => {
    const message = friendlyMessage(code, ar.errors)
    expect(message).toBe(ar.errors[code])
    expect(message).toMatch(/[\u0600-\u06FF]/)
    expect(message).not.toBe(en.errors[code])
  })

  it('says incorrect email or password in Arabic without revealing which', () => {
    expect(friendlyMessage('invalidCredentials', ar.errors)).toBe(ar.errors.invalidCredentials)
  })

  it.each(['internalError', 'somethingNew'])('falls back to the Arabic generic message for %s', (code) => {
    expect(friendlyMessage(code, ar.errors)).toBe(ar.errors.generic)
    expect(ar.errors.generic).toMatch(/[\u0600-\u06FF]/)
  })
})
