import { defineConfig } from 'vitest/config'
export default defineConfig({
  resolve: {
    alias: {
      '@': `${import.meta.dirname}/src`,
    },
  },
  test: {
    environment: 'jsdom',
    // Unmounts rendered components between tests. Profile tests import 'fake-indexeddb/auto' themselves.
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'api/**/*.test.ts', 'shared/**/*.test.ts', 'scripts/**/*.test.ts'],
    passWithNoTests: true,
  },
})
