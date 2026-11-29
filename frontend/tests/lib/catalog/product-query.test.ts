import { describe, expect, it } from 'vitest'
import {
  categoryHref,
  emptyQuery,
  PAGE_SIZE,
  parseProductQuery,
  productsHref,
  toApiParams,
  toSearchParams,
  updateQuery,
} from '@/lib/catalog/product-query'

const DEFAULTS = {
  search: undefined,
  category: undefined,
  color: [],
  size: [],
  minPrice: undefined,
  maxPrice: undefined,
  featured: false,
  sort: 'newest',
  page: 1,
}

describe('parseProductQuery', () => {
  it('returns the defaults for an empty address', () => {
    expect(parseProductQuery({})).toEqual(DEFAULTS)
    expect(emptyQuery()).toEqual(DEFAULTS)
  })

  it('reads every parameter from Next.js searchParams', () => {
    expect(
      parseProductQuery({
        search: '  shoes ',
        category: 'shoes',
        color: ['Black', 'White'],
        size: '42',
        minPrice: '100',
        maxPrice: '900.5',
        featured: 'true',
        sort: 'priceAsc',
        page: '2',
      }),
    ).toEqual({
      search: 'shoes',
      category: 'shoes',
      color: ['Black', 'White'],
      size: ['42'],
      minPrice: 100,
      maxPrice: 900.5,
      featured: true,
      sort: 'priceAsc',
      page: 2,
    })
  })

  it('reads a URLSearchParams with repeated keys', () => {
    const query = parseProductQuery(new URLSearchParams('size=42&size=43&search=a&search=b'))
    expect(query.size).toEqual(['42', '43'])
    expect(query.search).toBe('a')
  })

  it.each([
    ['search', { search: '   ' }, 'search', undefined],
    ['search over 100 characters', { search: 'x'.repeat(101) }, 'search', undefined],
    ['category with capitals', { category: 'Shoes' }, 'category', undefined],
    ['category with symbols', { category: 'shoes!!' }, 'category', undefined],
    ['category with a double dash', { category: 'men--pants' }, 'category', undefined],
    ['negative price', { minPrice: '-1' }, 'minPrice', undefined],
    ['price in letters', { maxPrice: 'cheap' }, 'maxPrice', undefined],
    ['empty price', { minPrice: '' }, 'minPrice', undefined],
    ['infinite price', { maxPrice: 'Infinity' }, 'maxPrice', undefined],
    ['featured other than true', { featured: '1' }, 'featured', false],
    ['unknown sort', { sort: 'cheapest' }, 'sort', 'newest'],
    ['page 0', { page: '0' }, 'page', 1],
    ['fractional page', { page: '2.5' }, 'page', 1],
    ['page in letters', { page: 'two' }, 'page', 1],
  ] as [string, Record<string, string>, string, unknown][])('falls back for an invalid %s without touching other values', (_case, params, field, expected) => {
    const query = parseProductQuery({ ...params, sort: field === 'sort' ? params.sort : 'nameAsc' })
    expect(query[field as keyof typeof query]).toEqual(expected)
    if (field !== 'sort') expect(query.sort).toBe('nameAsc')
  })

  it('drops both prices when the minimum is above the maximum', () => {
    const query = parseProductQuery({ minPrice: '900', maxPrice: '100', search: 'tee' })
    expect(query).toMatchObject({ minPrice: undefined, maxPrice: undefined, search: 'tee' })
  })

  it('keeps equal minimum and maximum prices, and a single bound', () => {
    expect(parseProductQuery({ minPrice: '350', maxPrice: '350' })).toMatchObject({ minPrice: 350, maxPrice: 350 })
    expect(parseProductQuery({ maxPrice: '0' })).toMatchObject({ minPrice: undefined, maxPrice: 0 })
  })

  it('trims, de-duplicates and drops invalid colors and sizes one by one', () => {
    const query = parseProductQuery({
      color: ['Black', ' Black ', '', 'x'.repeat(51), 'White'],
      size: ['42', '42', 'y'.repeat(21), 'M'],
    })
    expect(query.color).toEqual(['Black', 'White'])
    expect(query.size).toEqual(['42', 'M'])
  })
})

describe('toSearchParams / productsHref', () => {
  it('omits every default', () => {
    expect(toSearchParams(emptyQuery()).toString()).toBe('')
    expect(productsHref(emptyQuery())).toBe('/products')
  })

  it('writes the canonical order with repeated keys', () => {
    const query = parseProductQuery({
      page: '3',
      sort: 'priceDesc',
      featured: 'true',
      maxPrice: '900',
      minPrice: '0',
      size: ['42', '43'],
      color: 'Black',
      category: 'shoes',
      search: 'run',
    })
    expect(productsHref(query)).toBe(
      '/products?search=run&category=shoes&color=Black&size=42&size=43&minPrice=0&maxPrice=900&featured=true&sort=priceDesc&page=3',
    )
  })

  it('round-trips through the URL', () => {
    const query = parseProductQuery({ search: 'tee', color: ['Black', 'Gray'], sort: 'nameAsc', page: '2' })
    expect(parseProductQuery(toSearchParams(query))).toEqual(query)
  })
})

describe('updateQuery', () => {
  const onPage3 = parseProductQuery({ category: 'men', page: '3' })

  it('resets the page when a filter or the sort changes', () => {
    expect(updateQuery(onPage3, { color: ['Black'] })).toMatchObject({ category: 'men', color: ['Black'], page: 1 })
    expect(updateQuery(onPage3, { sort: 'priceAsc' }).page).toBe(1)
  })

  it('keeps an explicit page change', () => {
    expect(updateQuery(onPage3, { page: 4 }).page).toBe(4)
  })
})

describe('toApiParams', () => {
  it('adds the fixed page size of 12', () => {
    expect(PAGE_SIZE).toBe(12)
    expect(toApiParams(parseProductQuery({ size: '42', search: 'shoes' }))).toMatchObject({
      search: 'shoes',
      size: ['42'],
      page: 1,
      pageSize: 12,
    })
  })
})

describe('categoryHref', () => {
  it('links to the product list of one category', () => {
    expect(categoryHref('shoes')).toBe('/products?category=shoes')
    expect(categoryHref('men-t-shirts')).toBe('/products?category=men-t-shirts')
  })
})
