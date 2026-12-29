import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CartNotice, parseCartNotice } from '@/components/cart/cart-notice'
import { CustomerCartView } from '@/components/cart/customer-cart-view'
import { EmptyCart } from '@/components/cart/empty-cart'
import { GuestCartView } from '@/components/cart/guest-cart-view'
import { getI18n } from '@/i18n/server'
import { getSession } from '@/lib/auth/session'
import { fromServerCart } from '@/lib/cart/cart-view'
import { loadCartForPage } from '@/lib/cart/load-cart'
import { getConfig } from '@/lib/config'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.meta.cart }
}

interface CartPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** The customer's server cart; never the browser's guest cart (spec FR-002). */
async function customerCart() {
  const cart = fromServerCart(await loadCartForPage('/cart'), getConfig().imagesBaseUrl)
  if (cart.lines.length === 0) return <EmptyCart />
  return <CustomerCartView cart={cart} />
}

/** One page for both carts (contracts/routes.md); the proxy already sends admins to /admin. */
export default async function CartPage({ searchParams }: Readonly<CartPageProps>) {
  const [params, session, { t }] = await Promise.all([searchParams, getSession(), getI18n()])
  if (session?.user.role === 'Admin') redirect('/admin')
  const notice = parseCartNotice(firstParam(params.notice))
  const content = session ? await customerCart() : <GuestCartView />

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">{t.cart.title}</h1>
      <CartNotice notice={notice} messages={t.cart} />
      {content}
    </section>
  )
}
