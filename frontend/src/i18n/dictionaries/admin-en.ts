// English text of the admin area (008 research R2), reached as `t.admin`. The Arabic one (admin-ar.ts)
// is typed against this one, so a missing key fails the typecheck.

import type { PluralForms } from '../format'

const forms = (value: PluralForms): PluralForms => value

export const adminEn = {
  area: 'Admin area',
  nav: {
    label: 'Admin',
    dashboard: 'Dashboard',
    products: 'Products',
    categories: 'Categories',
    orders: 'Orders',
    viewStore: 'View store',
  },
  dateRange: {
    label: 'Date range',
    from: 'From',
    to: 'To',
    show: 'Show',
    reversed: 'The start date must be on or before the end date.',
    tooLong: 'The range can be at most {days} days.',
  },
  dashboard: {
    title: 'Dashboard',
    figures: 'Figures',
    revenue: 'Revenue',
    orders: 'Orders',
    byStatus: 'Orders by status',
    statusCount: '{status}: {count}',
    orderCount: forms({ one: '{count} order', other: '{count} orders' }),
    bestSellers: 'Best sellers',
    noSales: 'No sales in this range.',
    sold: '{count} sold',
    lowStock: 'Low stock',
    noLowStock: 'No low-stock variants.',
    left: '{count} left',
  },
}
