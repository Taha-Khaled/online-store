import { z } from 'zod'
import type { OrderStatus } from '@/lib/api/types'
import { cairoDayStartUtc, addDays, isCairoDate } from '../cairo-dates'
import { adminEn } from '@/i18n/dictionaries/admin-en'
import type { RangeMessages } from '../dashboard/range'

// The admin order list's state lives in the URL (specs/007-frontend-admin/data-model.md "Form models"
// Order filters `status`, `search`, `from`, `to` and "URL state" `/admin/orders`; research R11). Each
// value falls back to its default on its own; a reversed date range is dropped with a message.

export const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const satisfies readonly OrderStatus[]

/** The list's state in the address. `from` and `to` are Cairo dates (`YYYY-MM-DD`), both included. */
export interface AdminOrderListQuery {
  status?: OrderStatus
  search?: string
  from?: string
  to?: string
  page: number
}

/** The parameters for GET /api/admin/orders: the dates as the API's UTC range (`to` exclusive). */
export interface AdminOrderApiQuery {
  status?: OrderStatus
  search?: string
  from?: string
  to?: string
  page: number
}

export interface ParsedOrderList {
  query: AdminOrderListQuery
  api: AdminOrderApiQuery
  /** Set when the dates were reversed and so dropped. */
  rangeMessage?: string
}

type RawSearchParams = Record<string, string | string[] | undefined>

const MAX_PAGE = 2_147_483_647

const statusSchema = z.enum(ORDER_STATUSES).optional().catch(undefined)
const searchSchema = z.string().trim().min(1).max(100).optional().catch(undefined)
const dateSchema = z.string().refine(isCairoDate).optional().catch(undefined)
const pageSchema = z.coerce.number().int().min(1).max(MAX_PAGE).catch(1)

function first(params: RawSearchParams, key: string): string | undefined {
  const value = params[key]
  return Array.isArray(value) ? value[0] : value
}

function toApi(query: AdminOrderListQuery): AdminOrderApiQuery {
  return {
    status: query.status,
    search: query.search,
    from: query.from && cairoDayStartUtc(query.from),
    to: query.to && cairoDayStartUtc(addDays(query.to, 1)),
    page: query.page,
  }
}

/** Reads the list's state; the reversed-range message is in the admin's language (English by default). */
export function parseAdminOrderQuery(params: RawSearchParams, messages: RangeMessages = adminEn.dateRange): ParsedOrderList {
  const query: AdminOrderListQuery = {
    status: statusSchema.parse(first(params, 'status')),
    search: searchSchema.parse(first(params, 'search')),
    from: dateSchema.parse(first(params, 'from')),
    to: dateSchema.parse(first(params, 'to')),
    page: pageSchema.parse(first(params, 'page')),
  }
  if (query.from && query.to && query.from > query.to) {
    const kept = { ...query, from: undefined, to: undefined }
    return { query: kept, api: toApi(kept), rangeMessage: messages.reversed }
  }
  return { query, api: toApi(query) }
}

/** `/admin/orders` link for a query: defaults omitted, every other value kept. */
export function adminOrdersHref(query: AdminOrderListQuery): string {
  const params = new URLSearchParams()
  if (query.status) params.set('status', query.status)
  if (query.search) params.set('search', query.search)
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  if (query.page !== 1) params.set('page', String(query.page))
  const search = params.toString()
  return search ? `/admin/orders?${search}` : '/admin/orders'
}
