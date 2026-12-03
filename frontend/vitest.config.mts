import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const stub = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      // `server-only` throws outside a React Server environment; tests run plain Node/jsdom.
      'server-only': stub('./tests/helpers/server-only-stub.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['./tests/setup.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/components/ui/**', 'src/**/*.config.*', 'src/lib/api/types.ts', 'src/lib/api/admin/types.ts'],
      reporter: ['text', 'html'],
      thresholds: { lines: 80, branches: 80 },
    },
  },
})
