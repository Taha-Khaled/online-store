import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CartLines } from '@/components/cart/cart-lines'
import { CartSummary } from '@/components/cart/cart-summary'
import { CheckoutForm } from '@/components/checkout/checkout-form'
import { getI18n } from '@/i18n/server'
import { getSession } from '@/lib/auth/session'
import { fromServerCart } from '@/lib/cart/cart-view'
import { loadCartForPage } from '@/lib/cart/load-cart'
import { getConfig } from '@/lib/config'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.checkout.title }
}

const CHECKOUT_PATH = '/checkout'

/**
 * Checkout for customers (spec FR-023–FR-027). The proxy already sends visitors to login and
 * admins to /admin; the page checks again. An empty cart, or one that cannot be checked out, goes
 * back to /cart with a message.
 */
export default async function CheckoutPage() {
  const session = await getSession()
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent(CHECKOUT_PATH)}`)
  if (session.user.role === 'Admin') redirect('/admin')

  const cart = fromServerCart(await loadCartForPage(CHECKOUT_PATH), getConfig().imagesBaseUrl)
  if (cart.lines.length === 0) redirect('/cart?notice=empty')
  if (!cart.shipping?.canCheckout) redirect('/cart?notice=unavailable')
  const { t } = await getI18n()

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">{t.checkout.title}</h1>
      <div className="grid gap-8 md:grid-cols-[1fr_22rem]">
        <CheckoutForm defaultName={session.user.fullName} />
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">{t.checkout.yourOrder}</h2>
          <CartLines lines={cart.lines} />
          <CartSummary cart={cart} />
        </div>
      </div>
    </section>
  )
}
