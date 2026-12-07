import { describe, expect, it } from 'vitest'
import { adminProductsHref, parseAdminProductQuery, type AdminProductListQuery } from '@/lib/admin/products/list-query'

const DEFAULTS: AdminProductListQuery = {
  search: undefined,
  categoryId: undefined,
  active: undefined,
  featured: undefined,
  lowStock: undefined,
  sort: 'newest',
  page: 1,
}

describe('parseAdminProductQuery (data-model.md "URL state" /admin/products)', () => {
  it('uses the defaults for an empty address', () => {
    expect(parseAdminProductQuery({})).toEqual(DEFAULTS)
  })

  it('reads every valid value', () => {
    expect(
      parseAdminProductQuery({
        search: '  MTS-001-BLK-M ',
        categoryId: '4',
        active: 'false',
        featured: 'true',
        lowStock: 'true',
        sort: 'priceDesc',
        page: '3',
      }),
    ).toEqual({ search: 'MTS-001-BLK-M', categoryId: 4, active: false, featured: true, lowStock: true, sort: 'priceDesc', page: 3 })
  })

  it('takes the first value of a repeated parameter', () => {
    expect(parseAdminProductQuery({ sort: ['nameAsc', 'priceAsc'] }).sort).toBe('nameAsc')
  })

  const VALID = { search: 'shirt', categoryId: '4', active: 'true', featured: 'false', lowStock: 'true', sort: 'nameDesc', page: '2' }
  const PARSED: AdminProductListQuery = { search: 'shirt', categoryId: 4, active: true, featured: false, lowStock: true, sort: 'nameDesc', page: 2 }

  it.each([
    ['search', '   '],
    ['search', 'x'.repeat(101)],
    ['categoryId', '0'],
    ['categoryId', '-3'],
    ['categoryId', 'abc'],
    ['categoryId', '04'],
    ['categoryId', '2147483648'],
    ['active', 'yes'],
    ['featured', '1'],
    ['lowStock', 'TRUE'],
    ['sort', 'cheapest'],
    ['page', '0'],
    ['page', '1.5'],
    ['page', 'two'],
  ] as const)('drops an invalid %s (%s) alone and keeps the others', (key, value) => {
    expect(parseAdminProductQuery({ ...VALID, [key]: value })).toEqual({ ...PARSED, [key]: DEFAULTS[key] })
  })

  it('keeps valid neighbours when one value is invalid', () => {
    expect(parseAdminProductQuery({ categoryId: 'x', lowStock: 'true', page: '-1', sort: 'priceAsc' })).toEqual({
      ...DEFAULTS,
      lowStock: true,
      sort: 'priceAsc',
    })
  })

  it('accepts the largest id', () => {
    expect(parseAdminProductQuery({ categoryId: '2147483647' }).categoryId).toBe(2_147_483_647)
  })
})

describe('adminProductsHref', () => {
  it('is the bare list for the defaults', () => {
    expect(adminProductsHref(DEFAULTS)).toBe('/admin/products')
  })

  it('keeps every set value and leaves out defaults', () => {
    expect(
      adminProductsHref({ search: 'tee shirt', categoryId: 4, active: false, featured: true, lowStock: true, sort: 'nameAsc', page: 2 }),
    ).toBe('/admin/products?search=tee+shirt&categoryId=4&active=false&featured=true&lowStock=true&sort=nameAsc&page=2')
  })

  it('round-trips through the parser', () => {
    const query: AdminProductListQuery = { ...DEFAULTS, search: 'MTS-001', lowStock: false, page: 4 }
    const href = adminProductsHref(query)
    const params = Object.fromEntries(new URL(href, 'http://store.test').searchParams)
    expect(parseAdminProductQuery(params)).toEqual(query)
  })
})
