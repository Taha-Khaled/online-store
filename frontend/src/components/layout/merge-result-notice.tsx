'use client'

import { X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { interpolate } from '@/i18n/format'
import { decodeMergeResult, MERGE_COOKIE, type MergeNotice, type MergeOutcome } from '@/lib/auth/merge-cookie'
import { clearGuestCart } from '@/lib/cart/guest-cart-store'

// The browser half of the guest cart merge (006 research R4; contracts/browser-state.md "Merge flash
// cookie"). The login action merged on the server and redirected; this reads the outcome it left in
// `store_merge_result`, deletes the cookie, clears the guest cart only when the merge succeeded, and
// shows what changed. It runs on every pathname change because the root layout stays mounted on
// client-side navigation, and the login redirect always changes the pathname.

/** Outcomes already handled in this page's life, so a re-render never repeats one. */
const processed = new Set<string>()

function readMergeCookie(): string | undefined {
  const prefix = `${MERGE_COOKIE}=`
  return document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length)
}

function deleteMergeCookie(): void {
  document.cookie = `${MERGE_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`
}

function reasonText({ reason, quantity }: MergeNotice, messages: Dictionary['mergeNotice']): string {
  switch (reason) {
    case 'outOfStock':
      return messages.outOfStock
    case 'quantityReduced':
      return interpolate(messages.quantityReduced, { quantity })
    case 'cartFull':
      return messages.cartFull
    default:
      return messages.unavailable
  }
}

/** Reads, deletes and acts on the merge outcome; returns it when there is something to tell. */
function takeMergeOutcome(): MergeOutcome | null {
  const value = readMergeCookie()
  if (value === undefined) return null
  deleteMergeCookie()
  const outcome = decodeMergeResult(value)
  if (!outcome || processed.has(outcome.id)) return null
  processed.add(outcome.id)
  // Only a successful merge may remove the guest cart; otherwise it waits for the next login.
  if (outcome.ok) clearGuestCart()
  return outcome.adjustments.length + outcome.more > 0 ? outcome : null
}

// The notice comes from outside React (a cookie), so it is held in a small external store.
type Shown = { pathname: string; outcome: MergeOutcome } | null

let shownNotice: Shown = null
const listeners = new Set<() => void>()

function showNotice(next: Shown): void {
  shownNotice = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getShown = (): Shown => shownNotice
const getServerShown = (): Shown => null

export function MergeResultNotice() {
  const { t, plural } = useI18n()
  const pathname = usePathname()
  const shown = useSyncExternalStore(subscribe, getShown, getServerShown)

  useEffect(() => {
    // Shown once, on the page the customer landed on: coming back to that page later shows nothing.
    if (shownNotice && shownNotice.pathname !== pathname) showNotice(null)
    const outcome = takeMergeOutcome()
    if (outcome) showNotice({ pathname, outcome })
  }, [pathname])

  useEffect(() => () => showNotice(null), [])

  if (!shown || shown.pathname !== pathname) return null
  const { adjustments, more } = shown.outcome

  return (
    <div role="status" className="mb-6 flex items-start gap-3 rounded-md border bg-muted px-4 py-3 text-sm">
      <div className="flex flex-1 flex-col gap-1">
        <p className="font-medium">{t.mergeNotice.title}</p>
        <ul className="list-disc ps-5">
          {adjustments.map((adjustment, index) => (
            // Entries have no id of their own; the list never changes while it is shown.
            <li key={index}>
              <bdi>{adjustment.name ?? t.common.anItem}</bdi> — {reasonText(adjustment, t.mergeNotice)}
            </li>
          ))}
        </ul>
        {more > 0 && <p>{plural(t.mergeNotice.more, more)}</p>}
      </div>
      <Button variant="ghost" size="icon-sm" aria-label={t.common.dismiss} onClick={() => showNotice(null)}>
        <X aria-hidden="true" />
      </Button>
    </div>
  )
}
