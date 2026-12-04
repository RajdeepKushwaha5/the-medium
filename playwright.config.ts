import { defineConfig, devices } from '@playwright/test'

/**
 * Viewports from board-ui design.md section 5. The first three are the required
 * sizes; the compact two are the smallest supported windows for each width class.
 * Reduced motion is a test level option: `test.use({ reducedMotion: 'reduce' })`.
 */
const SIZES = [
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1366x657', width: 1366, height: 657 },
  { name: '1024x720', width: 1024, height: 720 },
] as const

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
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
