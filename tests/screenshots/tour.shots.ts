/// <reference types="node" />
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, type Page } from '@playwright/test'
import { TOUR_SCRIPT } from '../../src/tour/script.ts'

/**
 * Screenshots of the 60 second tour for review (board-ui "Try it in 60 seconds"): `npm run
 * screenshots`. One file per state per size in docs/screenshots/tour/, named
 * `<width>x<height>-<state>.png`.
 */
const OUT = resolve(process.cwd(), 'docs/screenshots/tour')

const REFUSE_FULLSCREEN = `Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('refused')) };`

async function openTour(page: Page): Promise<void> {
  await page.addInitScript(REFUSE_FULLSCREEN)
  await page.goto('/')
  await page.getByRole('button', { name: /^Try it in 60 seconds/ }).click()
  await page.locator('[data-tour]').waitFor()
  await page.evaluate(() => document.fonts.ready)
}

async function shot(page: Page, state: string): Promise<void> {
  mkdirSync(OUT, { recursive: true })
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 }
  await page.screenshot({ path: resolve(OUT, `${width}x${height}-${state}.png`) })
}

test('tour: first question and recorded replies', async ({ page }) => {
  await openTour(page)
  await page.waitForTimeout(300)
  await shot(page, 'first-question')
})

test('tour: end card', async ({ page }) => {
  await openTour(page)
  for (const exchange of TOUR_SCRIPT) {
    await page.locator('[data-page="replies"]').getByText(exchange.replies[0] ?? '').click()
    await page.waitForTimeout(100)
  }
  await page.locator('[data-tour-end]').waitFor()
  await shot(page, 'end-card')
})

test('tour: emergency preview', async ({ page }) => {
  await openTour(page)
  for (const exchange of TOUR_SCRIPT) {
    await page.locator('[data-page="replies"]').getByText(exchange.replies[0] ?? '').click()
    await page.waitForTimeout(100)
  }
  await page.locator('[data-tour-end]').waitFor()
  await page.getByRole('button', { name: 'See the emergency alert' }).click()
  await page.waitForTimeout(200)
  await shot(page, 'emergency-preview')
})
