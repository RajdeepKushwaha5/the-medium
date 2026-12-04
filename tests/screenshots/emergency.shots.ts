/// <reference types="node" />
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, type Page } from '@playwright/test'
/**
 * Screenshots of the emergency alert for review (board-ui task 26): `npm run screenshots`. One file
 * per state per size in docs/screenshots/emergency/, named `<width>x<height>-<state>.png`. The alert
 * is opened with the network off, the way it must work.
 */
const OUT = resolve(process.cwd(), 'docs/screenshots/emergency')
const STUBS = `
  class FakeRecognition { start() {} stop() {} abort() {} }
  window.webkitSpeechRecognition = FakeRecognition;
  window.SpeechRecognition = FakeRecognition;
  const fake = { speak() {}, cancel() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
`
function seed(settings: Record<string, unknown>): string {
  return `localStorage.setItem('planchette:settings:v1', ${JSON.stringify(JSON.stringify(settings))});`
}
async function openAlert(page: Page, settings: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript(STUBS + seed({ cloudSuggestions: false, ...settings }))
  await page.goto('/')
  await page.getByRole('button', { name: /^Start/ }).click()
  await page.getByRole('button', { name: 'Use the mouse instead' }).click()
  await page.locator('[data-strip]').waitFor()
  await page.context().setOffline(true)
  await page.getByRole('button', { name: /Call for help/ }).click()
  await page.getByRole('alertdialog').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 2)
}
async function shot(page: Page, state: string): Promise<void> {
  mkdirSync(OUT, { recursive: true })
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 }
  await page.screenshot({ path: resolve(OUT, `${width}x${height}-${state}.png`) })
}
test('emergency alert, English', async ({ page }) => {
  await openAlert(page)
  await shot(page, 'alert-english')
})
test('emergency alert, Hindi', async ({ page }) => {
  await openAlert(page, { language: 'hi' })
  await shot(page, 'alert-hindi')
})
test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('emergency alert, still background', async ({ page }) => {
    await openAlert(page)
    await shot(page, 'alert-reduced-motion')
  })
})
