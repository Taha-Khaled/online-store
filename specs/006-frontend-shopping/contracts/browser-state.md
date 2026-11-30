# Contract: Browser State (006-frontend-shopping)

The only state the browser keeps for this feature. Neither holds a token (constitution III).

## Guest cart store — `lib/cart/guest-cart-store.ts` (client only)

| Export | Behaviour |
|---|---|
| `useGuestCart(): readonly GuestLine[]` | `useSyncExternalStore`; server snapshot `[]` |
| `useGuestUnitCount(): number` | Σ quantity of the above |
| `readGuestCart(): GuestLine[]` | normalized read (for form submits) |
| `addToGuestCart(entry, maxQuantity): AddResult` | `added` \| `capped` \| `atLimit` \| `cartFull` |
| `setGuestQuantity(variantId, quantity)` | 1–5; unknown variant ignored |
| `removeFromGuestCart(variantId)` | — |
| `clearGuestCart()` | removes the key |

Key `store_guest_cart_v1`; format and normalization in
[data-model.md](../data-model.md#guest-cart--localstoragestore_guest_cart_v1). Writes notify this
tab's subscribers; `storage` events for the key notify other tabs' subscribers. Storage errors →
in-memory fallback for the page's life, no error shown.

## Merge flash cookie — `store_merge_result`

Written by `loginAction` / `registerAction` ([server-actions.md](server-actions.md#login--register-005-extended--libauthactionsts));
read and deleted by `MergeResultNotice` (client, root layout) on mount and on each pathname
change:

1. Read and parse (zod). Invalid → delete, stop.
2. Delete the cookie (`Max-Age=0; Path=/`). Skip if `id` already processed.
3. `ok: true` → `clearGuestCart()`. `ok: false` → keep the guest cart.
4. Adjustments → show "Some items from your cart changed:" with one line per entry
   ("Classic Cotton T-Shirt — out of stock", "… — quantity reduced to 1", "… — no longer
   available", "… — your cart is full") and "and N more items" when `more > 0`. Dismissible;
   hidden on the next pathname change.

Attributes: `Path=/`, `Max-Age=60`, `SameSite=Lax`, `Secure` in production, not httpOnly.
