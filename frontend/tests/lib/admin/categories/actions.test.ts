// @vitest-environment node
import { http } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCategoryAction, deleteCategoryAction, renameCategoryAction } from '@/lib/admin/categories/actions'
import { ar } from '@/i18n/dictionaries/ar'
import { isolate } from '@/i18n/format'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../../../fixtures/auth'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { redirectTarget } from '../../../helpers/redirect'
import { adminCategories } from '../../../msw/admin'
import { apiError, callCount } from '../../../msw/handlers'
import { server } from '../../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const CHECK = 'Please check the highlighted fields.'
const SESSION_ENDED = '/auth/session-ended?returnUrl=%2Fadmin%2Fcategories'
const unauthorized = () => apiError(401, 'unauthorized', 'Authentication is required.')
const category = (slug: string) => adminCategories().find((c) => c.slug === slug)

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  vi.mocked(revalidatePath).mockClear()
})

describe('createCategoryAction', () => {
  it('creates "Hoodies" under Men with the slug men-hoodies and refreshes (AC 9)', async () => {
    expect(await createCategoryAction({ name: ' Hoodies ', parentId: 1 })).toEqual({ ok: true, notice: `${isolate('Hoodies')} created with the slug ${isolate('men-hoodies')}.` })
    expect(category('men-hoodies')).toMatchObject({ name: 'Hoodies', parentId: 1 })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('creates a top-level category', async () => {
    expect(await createCategoryAction({ name: 'Kids', parentId: null })).toEqual({ ok: true, notice: `${isolate('Kids')} created with the slug ${isolate('kids')}.` })
    expect(category('kids')?.parentId).toBeNull()
  })

  it('puts a slug that already exists on the name field', async () => {
    expect(await createCategoryAction({ name: 'T-Shirts', parentId: 1 })).toEqual({
      ok: false,
      message: 'A category with this slug already exists.',
      fieldErrors: { name: 'A category with this slug already exists.' },
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("puts the API's field errors on the form's fields", async () => {
    expect(await createCategoryAction({ name: 'Hoodies', parentId: 4 })).toEqual({
      ok: false,
      message: CHECK,
      fieldErrors: { parentId: 'Choose a top-level category.' },
    })
  })

  it('refuses invalid input without calling the API', async () => {
    expect(await createCategoryAction({ name: '!!', parentId: null })).toEqual({
      ok: false,
      message: CHECK,
      fieldErrors: { name: 'The name needs at least one letter or digit.' },
    })
    expect(await createCategoryAction({ name: 'Hoodies', parentId: '1' })).toMatchObject({ ok: false })
    expect(callCount('POST /api/admin/categories')).toBe(0)
  })

  it('ends a session the API no longer accepts and comes back to the categories', async () => {
    server.use(http.post(`${API}/api/admin/categories`, unauthorized))
    await expect(redirectTarget(createCategoryAction({ name: 'Kids', parentId: null }))).resolves.toBe(SESSION_ENDED)
  })
})

describe('renameCategoryAction', () => {
  it('renames and says the slug stays (AC 9)', async () => {
    expect(await renameCategoryAction({ categoryId: 4, name: 'Tees' })).toEqual({ ok: true, notice: `Renamed to ${isolate('Tees')}. The slug stays ${isolate('men-t-shirts')}.` })
    expect(category('men-t-shirts')?.name).toBe('Tees')
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('says when the category no longer exists', async () => {
    expect(await renameCategoryAction({ categoryId: 999, name: 'Tees' })).toEqual({ ok: false, message: 'This category no longer exists.' })
  })

  it("puts the API's name error on the field", async () => {
    server.use(http.put(`${API}/api/admin/categories/:id`, () => apiError(400, 'validationFailed', 'Bad.', { name: ['Too long.'] })))
    expect(await renameCategoryAction({ categoryId: 4, name: 'Tees' })).toEqual({ ok: false, message: CHECK, fieldErrors: { name: 'Too long.' } })
  })

  it('refuses invalid input without calling the API', async () => {
    expect(await renameCategoryAction({ categoryId: 4, name: 'A' })).toMatchObject({ ok: false, fieldErrors: { name: 'Name must be at least 2 characters.' } })
    expect(await renameCategoryAction({ categoryId: 0, name: 'Tees' })).toMatchObject({ ok: false })
    expect(callCount('PUT /api/admin/categories/:id')).toBe(0)
  })

  it('ends a session the API no longer accepts and comes back to the categories', async () => {
    server.use(http.put(`${API}/api/admin/categories/:id`, unauthorized))
    await expect(redirectTarget(renameCategoryAction({ categoryId: 4, name: 'Tees' }))).resolves.toBe(SESSION_ENDED)
  })
})

describe('deleteCategoryAction', () => {
  it('deletes an unused category and refreshes', async () => {
    await createCategoryAction({ name: 'Kids', parentId: null })
    const kids = category('kids')!
    vi.mocked(revalidatePath).mockClear()
    expect(await deleteCategoryAction({ categoryId: kids.id })).toEqual({ ok: true })
    expect(category('kids')).toBeUndefined()
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('explains that a category in use cannot be deleted (AC 9)', async () => {
    expect(await deleteCategoryAction({ categoryId: 1 })).toEqual({
      ok: false,
      message: "This category still has products or subcategories, so it can't be deleted.",
    })
    expect(category('men')).toBeDefined()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('says when the category no longer exists', async () => {
    expect(await deleteCategoryAction({ categoryId: 999 })).toEqual({ ok: false, message: 'This category no longer exists.' })
  })

  it.each([0, -1, 1.5, 2_147_483_648, '1'])('refuses the id %j without calling the API', async (categoryId) => {
    expect(await deleteCategoryAction({ categoryId })).toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('DELETE /api/admin/categories/:id')).toBe(0)
  })

  it('ends a session the API no longer accepts and comes back to the categories', async () => {
    server.use(http.delete(`${API}/api/admin/categories/:id`, unauthorized))
    await expect(redirectTarget(deleteCategoryAction({ categoryId: 1 }))).resolves.toBe(SESSION_ENDED)
  })
})

describe('category actions in Arabic', () => {
  const m = ar.admin.categories

  beforeEach(() => jar.set('locale', 'ar'))

  it('creates and renames with Arabic notices, keeping names and slugs as entered', async () => {
    expect(await createCategoryAction({ name: 'Hoodies', parentId: 1 })).toEqual({ ok: true, notice: `${isolate('Hoodies')} اتعمل بالرابط ${isolate('men-hoodies')}.` })
    expect(await renameCategoryAction({ categoryId: 4, name: 'Tees' })).toEqual({ ok: true, notice: `الاسم بقى ${isolate('Tees')}. والرابط هيفضل ${isolate('men-t-shirts')}.` })
  })

  it('explains create and rename problems in Arabic', async () => {
    expect(await createCategoryAction({ name: 'T-Shirts', parentId: 1 })).toEqual({
      ok: false,
      message: m.messages.slugTaken,
      fieldErrors: { name: m.messages.slugTaken },
    })
    expect(await createCategoryAction({ name: 'a', parentId: 0 })).toEqual({
      ok: false,
      message: ar.errors.validationFailed,
      fieldErrors: { name: m.validation.nameMin, parentId: m.validation.parentRequired },
    })
    expect(await renameCategoryAction({ categoryId: 999, name: 'Tees' })).toEqual({ ok: false, message: m.messages.gone })
  })

  it('explains delete problems in Arabic', async () => {
    expect(await deleteCategoryAction({ categoryId: 1 })).toEqual({ ok: false, message: m.messages.inUse })
    expect(await deleteCategoryAction({ categoryId: 999 })).toEqual({ ok: false, message: m.messages.gone })
    expect(await deleteCategoryAction({ categoryId: 0 })).toEqual({ ok: false, message: ar.errors.generic })
  })
})
