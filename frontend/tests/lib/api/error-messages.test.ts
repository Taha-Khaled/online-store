import { describe, expect, it } from 'vitest'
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

  it.each(['internalError', 'unexpected', 'somethingNew'])('falls back to the generic message for %s', (code) => {
    expect(friendlyMessage(code)).toBe(GENERIC_ERROR_MESSAGE)
  })
})
