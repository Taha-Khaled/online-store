import type { adminEn } from './admin-en'

// Arabic text of the admin area, in everyday Egyptian Arabic without diacritics (008 spec Assumptions).

export const adminAr: typeof adminEn = {
  area: 'لوحة التحكم',
  nav: {
    label: 'لوحة التحكم',
    dashboard: 'الرئيسية',
    products: 'المنتجات',
    categories: 'الأقسام',
    orders: 'الطلبات',
    viewStore: 'افتح المتجر',
  },
  dateRange: {
    label: 'الفترة',
    from: 'من',
    to: 'لحد',
    show: 'اعرض',
  },
}
