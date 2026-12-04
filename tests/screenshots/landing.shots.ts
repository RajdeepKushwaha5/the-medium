/// <reference types="node" />
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, type Page } from '@playwright/test'

/**
 * Screenshots of the landing page for review (board-ui task 27): `npm run screenshots`.
 * One file per state per size in docs/screenshots/landing/, named `<width>x<height>-<state>.png`.
 */

const OUT = resolve(process.cwd(), 'docs/screenshots/landing')

async function open(page: Page): Promise<void> {
  await page.goto('/')
  await page.locator('h1').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
}

function file(page: Page, state: string): string {
  mkdirSync(OUT, { recursive: true })
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 }
  return resolve(OUT, `${width}x${height}-${state}.png`)
}

test('landing: first viewport', async ({ page }) => {
  await open(page)
  await page.screenshot({ path: file(page, 'first-viewport') })
})

test('landing: full page', async ({ page }) => {
  await open(page)
  await page.screenshot({ path: file(page, 'full-page'), fullPage: true })
})

test('landing: reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await page.screenshot({ path: file(page, 'reduced-motion') })
})

test('landing: dial mid-animation, planchette on the second L', async ({ page }) => {
  // Timeline: 1 s start pause, then 500 ms glide + 600 ms dwell per letter (H, E, L, L, O). The
  // second L is the fourth letter (index 3): pause + 3 letters, then its own glide, then partway
  // into its dwell so the ring reads mid-fill. The glide is a real CSS transition, so this needs
  // real wall clock time rather than a virtual clock, which does not drive CSS transitions.
  await open(page)
  await page.waitForTimeout(1000 + 3 * (500 + 600) + 500 + 300)
  await page.screenshot({ path: file(page, 'dial-second-l') })
})
