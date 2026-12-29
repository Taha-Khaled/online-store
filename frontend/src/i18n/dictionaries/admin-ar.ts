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
    reversed: 'تاريخ البداية لازم يكون قبل تاريخ النهاية أو في نفس اليوم.',
    tooLong: 'الفترة متزيدش عن {days} يوم.',
  },
  dashboard: {
    title: 'الرئيسية',
    figures: 'الأرقام',
    revenue: 'الإيرادات',
    orders: 'الطلبات',
    byStatus: 'الطلبات حسب الحالة',
    statusCount: '{status}، {count}',
    orderCount: {
      zero: 'مفيش طلبات',
      one: 'طلب واحد',
      two: 'طلبين',
      few: '{count} طلبات',
      many: '{count} طلب',
      other: '{count} طلب',
    },
    bestSellers: 'الأكتر مبيعًا',
    noSales: 'مفيش مبيعات في الفترة دي.',
    sold: 'اتباع {count}',
    lowStock: 'مخزون قليل',
    noLowStock: 'مفيش أنواع مخزونها قليل.',
    left: 'فاضل {count}',
  },
}
