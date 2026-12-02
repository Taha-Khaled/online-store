// Order ids from the URL (specs/006-frontend-shopping/data-model.md "URL state", `id`). Pure. Anything
// that is not a positive whole number the API could hold is a 404 before any API call.

const MAX_ID = 2_147_483_647

export function parseOrderId(value: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(value)) return null
  const id = Number(value)
  return id <= MAX_ID ? id : null
}
