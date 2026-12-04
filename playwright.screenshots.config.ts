import { defineConfig, devices } from '@playwright/test'

/**
 * Saves screenshots of the board for review: `npm run screenshots`.
 * It is not part of `npx playwright test`. Files go to docs/screenshots/board/.
 */
const SIZES = [
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1024x768', width: 1024, height: 768 },
] as const

export default defineConfig({
  testDir: './tests/screenshots',
  testMatch: '**/*.shots.ts',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5173' },
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort --bypass-lock',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
  projects: SIZES.map((size) => ({
    name: size.name,
    use: { ...devices['Desktop Chrome'], viewport: { width: size.width, height: size.height } },
  })),
})
