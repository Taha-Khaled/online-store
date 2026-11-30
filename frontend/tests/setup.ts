import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setTestEnv } from './helpers/env'
import { resetCallCounts } from './msw/handlers'
import { server } from './msw/server'

setTestEnv()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

afterEach(() => {
  server.resetHandlers()
  resetCallCounts()
  if (typeof document !== 'undefined') cleanup()
})

afterAll(() => server.close())
