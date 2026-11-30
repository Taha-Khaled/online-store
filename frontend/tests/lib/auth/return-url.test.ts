import { describe, expect, it } from 'vitest'
import { landingPage, safeReturnUrl } from '@/lib/auth/return-url'

describe('landingPage', () => {
  it('sends admins to the admin area and customers home', () => {
    expect(landingPage('Admin')).toBe('/admin')
    expect(landingPage('Customer')).toBe('/')
  })
})

const HOME = '/'

describe('safeReturnUrl', () => {
  it.each([
    ['/account', '/account'],
    ['/products?color=Black', '/products?color=Black'],
    ['/products/classic-cotton-t-shirt#reviews', '/products/classic-cotton-t-shirt#reviews'],
    ['%2Faccount', '/account'],
    ['/products?search=t%20shirt', '/products?search=t shirt'],
  ])('follows the relative path %s', (raw, expected) => {
    expect(safeReturnUrl(raw, HOME)).toBe(expected)
  })

  it.each([
    ['another site', 'https://evil.com'],
    ['a protocol-relative URL', '//evil.com'],
    ['a backslash trick', '/\\evil.com'],
    ['a backslash anywhere', '/account\\..\\evil'],
    ['an encoded protocol-relative URL', '%2F%2Fevil.com'],
    ['an encoded slash after the first one', '/%2F%2Fevil.com'],
    ['an encoded backslash', '/%5Cevil.com'],
    ['a javascript: URL', 'javascript:alert(1)'],
    ['a data: URL', 'data:text/html,hi'],
    ['a path without a leading slash', 'account'],
    ['a control character', '/account%0d%0aSet-Cookie:x'],
    ['a tab', '/\t/evil.com'],
    ['a DEL character', '/account%7F'],
    ['the login page', '/login'],
    ['the login page with a query', '/login?returnUrl=/account'],
    ['the register page', '/register'],
    ['broken percent-encoding', '/%E0%A4%A'],
  ])('ignores %s', (_case, raw) => {
    expect(safeReturnUrl(raw, HOME)).toBe(HOME)
  })

  it.each([null, undefined, ''])('uses the fallback for %j', (raw) => {
    expect(safeReturnUrl(raw, '/admin')).toBe('/admin')
  })
})
