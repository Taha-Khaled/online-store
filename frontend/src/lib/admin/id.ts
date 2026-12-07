import { parseOrderId } from '@/lib/orders/order-id'

// Ids from admin URLs (specs/007-frontend-admin/data-model.md "URL state", `id`): a positive whole
// number the API can hold, else the page shows 404 before any API call. Same rule as 006's order
// ids, so the one implementation is reused rather than copied.
export const parseId = parseOrderId

/** True for an id a Server Action may put in an API path or a return path: one `parseId` reads back unchanged. */
export const isUrlId = (id: number): boolean => parseId(String(id)) === id
