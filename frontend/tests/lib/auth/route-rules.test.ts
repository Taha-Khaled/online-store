import { describe, expect, it } from 'vitest'
import { decideRoute } from '@/lib/auth/route-rules'

const next = { kind: 'next' }
const notAllowed = { kind: 'notAllowed' }
const redirect = (to: string) => ({ kind: 'redirect', to })

describe('decideRoute (research R6 table)', () => {
  describe('/account', () => {
    it('sends a visitor to login with the full path as returnUrl', () => {
      expect(decideRoute('/account', '', null)).toEqual(redirect('/login?returnUrl=%2Faccount'))
      expect(decideRoute('/account/orders', '?page=2', null)).toEqual(
        redirect('/login?returnUrl=%2Faccount%2Forders%3Fpage%3D2'),
      )
    })

    it('lets a customer in', () => {
      expect(decideRoute('/account', '', 'Customer')).toEqual(next)
    })

    it('sends an admin to /admin', () => {
      expect(decideRoute('/account', '', 'Admin')).toEqual(redirect('/admin'))
    })
  })

  describe('/checkout (006)', () => {
    it('sends a visitor to login and back to /checkout, keeping the query', () => {
      expect(decideRoute('/checkout', '', null)).toEqual(redirect('/login?returnUrl=%2Fcheckout'))
      expect(decideRoute('/checkout', '?step=1', null)).toEqual(redirect('/login?returnUrl=%2Fcheckout%3Fstep%3D1'))
    })

    it('lets a customer in', () => {
      expect(decideRoute('/checkout', '', 'Customer')).toEqual(next)
    })

    it('sends an admin to /admin', () => {
      expect(decideRoute('/checkout', '', 'Admin')).toEqual(redirect('/admin'))
    })
  })

  describe('/cart (006)', () => {
    it.each([null, 'Customer'] as const)('lets %s open the cart', (role) => {
      expect(decideRoute('/cart', '?notice=empty', role)).toEqual(next)
    })

    it('sends an admin to /admin', () => {
      expect(decideRoute('/cart', '', 'Admin')).toEqual(redirect('/admin'))
    })
  })

  describe('/account/orders (006)', () => {
    it('follows the /account rule', () => {
      expect(decideRoute('/account/orders/9', '?placed=1', null)).toEqual(
        redirect('/login?returnUrl=%2Faccount%2Forders%2F9%3Fplaced%3D1'),
      )
      expect(decideRoute('/account/orders', '', 'Customer')).toEqual(next)
      expect(decideRoute('/account/orders/9', '', 'Admin')).toEqual(redirect('/admin'))
    })
  })

  describe('/admin and below', () => {
    it('sends a visitor to login', () => {
      expect(decideRoute('/admin', '', null)).toEqual(redirect('/login?returnUrl=%2Fadmin'))
      expect(decideRoute('/admin/orders', '', null)).toEqual(redirect('/login?returnUrl=%2Fadmin%2Forders'))
    })

    it('shows a customer the not-allowed page', () => {
      expect(decideRoute('/admin', '', 'Customer')).toEqual(notAllowed)
      expect(decideRoute('/admin/products', '', 'Customer')).toEqual(notAllowed)
    })

    it('lets an admin in', () => {
      expect(decideRoute('/admin', '', 'Admin')).toEqual(next)
      expect(decideRoute('/admin/orders/7', '', 'Admin')).toEqual(next)
    })
  })

  describe('/login and /register', () => {
    it.each(['/login', '/register'])('lets a visitor open %s', (path) => {
      expect(decideRoute(path, '?returnUrl=%2Faccount', null)).toEqual(next)
    })

    it.each(['/login', '/register'])('sends a logged-in customer from %s home', (path) => {
      expect(decideRoute(path, '', 'Customer')).toEqual(redirect('/'))
    })

    it('sends a logged-in customer to a safe returnUrl', () => {
      expect(decideRoute('/login', '?returnUrl=%2Faccount', 'Customer')).toEqual(redirect('/account'))
    })

    it('ignores an unsafe returnUrl for a logged-in customer', () => {
      expect(decideRoute('/login', '?returnUrl=https%3A%2F%2Fevil.com', 'Customer')).toEqual(redirect('/'))
      expect(decideRoute('/login', '?returnUrl=%2F%2Fevil.com', 'Customer')).toEqual(redirect('/'))
    })

    it.each(['/login', '/register'])('sends an admin from %s to /admin', (path) => {
      expect(decideRoute(path, '?returnUrl=%2Faccount', 'Admin')).toEqual(redirect('/admin'))
    })
  })

  describe('everything else', () => {
    it.each([
      ['/', null],
      ['/products', 'Customer'],
      ['/products/classic-cotton-t-shirt', 'Admin'],
      ['/accounting', null],
      ['/cartx', 'Admin'],
      ['/checkouts', null],
      ['/administrator', 'Customer'],
      ['/auth/session-ended', 'Customer'],
      ['/not-allowed', null],
    ] as const)('lets anyone open %s (%s)', (path, role) => {
      expect(decideRoute(path, '', role)).toEqual(next)
    })
  })
})
