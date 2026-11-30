import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CartLines } from '@/components/cart/cart-lines'
import { CartNotice, parseCartNotice } from '@/components/cart/cart-notice'
import { CartSummary } from '@/components/cart/cart-summary'
import { EmptyCart } from '@/components/cart/empty-cart'
import { GuestCartView } from '@/components/cart/guest-cart-view'
import { getCart } from '@/lib/api/cart'
import { isApiError } from '@/lib/api/errors'
import type { Cart } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { fromServerCart } from '@/lib/cart/cart-view'
import { getConfig } from '@/lib/config'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = { title: 'Your cart' }

const RETURN_HERE = encodeURIComponent('/cart')

interface CartPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** A 401 means the session is no longer valid: clear it first, then log in and come back. */
async function loadCart(): Promise<Cart> {
  try {
    return await getCart()
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect(`/auth/session-ended?returnUrl=${RETURN_HERE}`)
    throw error
  }
}

/** The customer's server cart; never the browser's guest cart (spec FR-002). */
async function customerCart() {
  const cart = fromServerCart(await loadCart(), getConfig().imagesBaseUrl)
  if (cart.lines.length === 0) return <EmptyCart />

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
      <CartLines lines={cart.lines} />
      <CartSummary cart={cart} />
    </div>
  )
}

/** One page for both carts (contracts/routes.md); the proxy already sends admins to /admin. */
export default async function CartPage({ searchParams }: Readonly<CartPageProps>) {
  const [params, session] = await Promise.all([searchParams, getSession()])
  if (session?.user.role === 'Admin') redirect('/admin')
  const notice = parseCartNotice(firstParam(params.notice))
  const content = session ? await customerCart() : <GuestCartView />

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">Your cart</h1>
      <CartNotice notice={notice} />
      {content}
    </section>
  )
}
