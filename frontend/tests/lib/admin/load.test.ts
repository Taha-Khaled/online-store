import { describe, expect, it } from 'vitest'
import { loadAdminPage } from '@/lib/admin/load'
import { ApiError } from '@/lib/api/errors'
import { redirectTarget } from '../../helpers/redirect'

describe('loadAdminPage', () => {
  it('returns what the reads return', async () => {
    await expect(loadAdminPage('/admin/products', async () => 42)).resolves.toBe(42)
  })

  it('sends a 401 to session-ended and back to the page', async () => {
    const load = async () => {
      throw new ApiError({ status: 401, code: 'unauthorized', message: 'Authentication is required.' })
    }
    await expect(redirectTarget(loadAdminPage('/admin/products?page=2', load))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%3Fpage%3D2',
    )
  })

  it('rethrows other errors', async () => {
    const load = async () => {
      throw new ApiError({ status: 500, code: 'internalError', message: 'Unexpected error.' })
    }
    await expect(loadAdminPage('/admin', load)).rejects.toMatchObject({ code: 'internalError' })
  })
})
