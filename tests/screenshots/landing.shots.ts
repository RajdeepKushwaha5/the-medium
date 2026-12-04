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
