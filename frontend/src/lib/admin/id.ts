// Ids from admin URLs (specs/007-frontend-admin/data-model.md "URL state", `id`): a positive whole
// number the API can hold, else the page shows 404 before any API call. Same rule as 006's order
// ids, so the one implementation is reused rather than copied.
export { parseOrderId as parseId } from '@/lib/orders/order-id'
