'use client'

import { useSyncExternalStore } from 'react'
import { unitCount } from './cart-view'
import * as guestLines from './guest-lines'
import type { AddResult, GuestLine } from './guest-lines'

// The visitor's cart in localStorage (specs/006-frontend-shopping/contracts/browser-state.md;
// research R1). Components subscribe with useSyncExternalStore; other tabs follow through the
// `storage` event. If localStorage cannot be used, the cart lives in memory for this page only.

export const GUEST_CART_KEY = 'store_guest_cart_v1'

const EMPTY: readonly GuestLine[] = Object.freeze([])

const listeners = new Set<() => void>()
/** The cached snapshot; null when it must be read again. React needs the same object between reads. */
let snapshot: readonly GuestLine[] | null = null
/** Set once localStorage has failed: the cart then lives here for the rest of the page's life. */
let memory: GuestLine[] | null = null

function switchToMemory(lines: GuestLine[]): GuestLine[] {
  memory = lines
  return memory
}

function persist(lines: readonly GuestLine[]): void {
  if (lines.length === 0) localStorage.removeItem(GUEST_CART_KEY)
  else localStorage.setItem(GUEST_CART_KEY, guestLines.serializeGuestCart(lines))
}

/** Clean lines from storage; a stored value that had to be cleaned is written back. */
function load(): GuestLine[] {
  if (memory) return memory
  try {
    const text = localStorage.getItem(GUEST_CART_KEY)
    const lines = guestLines.parseStoredGuestCart(text)
    if (text !== null && text !== guestLines.serializeGuestCart(lines)) persist(lines)
    return lines
  } catch {
    return switchToMemory([])
  }
}

function save(lines: GuestLine[]): void {
  if (memory) switchToMemory(lines)
  else {
    try {
      persist(lines)
    } catch {
      switchToMemory(lines)
    }
  }
  snapshot = Object.freeze([...lines])
  for (const listener of listeners) listener()
}

function getSnapshot(): readonly GuestLine[] {
  snapshot ??= Object.freeze(load())
  return snapshot
}

/**
 * The lines for reads and changes outside React. Without subscribers the `storage` listener is not
 * attached, so the cache may miss another tab's change: read storage again.
 */
function current(): readonly GuestLine[] {
  if (listeners.size === 0) snapshot = null
  return getSnapshot()
}

function getServerSnapshot(): readonly GuestLine[] {
  return EMPTY
}

function onStorage(event: StorageEvent): void {
  // `key` is null when another tab cleared all of localStorage.
  if (event.key !== null && event.key !== GUEST_CART_KEY) return
  snapshot = null
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

/** The guest lines; empty during server rendering and hydration. */
export function useGuestCart(): readonly GuestLine[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** Units in the guest cart, for the header (spec FR-007). */
export function useGuestUnitCount(): number {
  return unitCount(useGuestCart())
}

/** The current lines, e.g. to send with the login form. */
export function readGuestCart(): GuestLine[] {
  return [...current()]
}

export function addToGuestCart(entry: GuestLine, maxQuantity: number): AddResult {
  const { lines, result } = guestLines.addGuestLine(current(), entry, maxQuantity)
  if (result.kind === 'added' || result.kind === 'capped') save(lines)
  return result
}

export function setGuestQuantity(variantId: number, quantity: number): void {
  save(guestLines.setGuestQuantity(current(), variantId, quantity))
}

export function removeFromGuestCart(variantId: number): void {
  save(guestLines.removeGuestLine(current(), variantId))
}

export function clearGuestCart(): void {
  save([])
}
