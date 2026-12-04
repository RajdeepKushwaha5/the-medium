import { expect, test } from '@playwright/test'
import { collectRequests } from './helpers.ts'

test('the landing page requests nothing from another origin (R2.2, R21.1)', async ({ page, baseURL }) => {
  const requests = collectRequests(page)
  await page.goto('/')
  // The app renders after the saved profile loads, so wait for the page before looking at fonts.
  await page.locator('h1').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  expect(baseURL).toBeTruthy()
  const appOrigin = new URL(baseURL ?? 'http://localhost:5173').origin
  expect(requests.origins()).toEqual([appOrigin])
})

test('the display and body fonts load from this site', async ({ page }) => {
  await page.goto('/')
  await page.locator('h1').first().waitFor()
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`)
  })
  expect(loaded.join(' ')).toContain('Cinzel')
  expect(loaded.join(' ')).toContain('Atkinson Hyperlegible')
})

// R2.4. The current landing page still has 14 px text. The page is rewritten in task 27,
// which removes this fixme.
test.fixme('every text node on the landing page is at least 16 px (R2.4)', async ({ page }) => {
  await page.goto('/')
  const small = await page.evaluate(() => {
    const found: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? '').trim()
      const el = node.parentElement
      if (!text || !el || el.closest('[data-debug]')) continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      if (size < 16) found.push(`${size}px ${text.slice(0, 30)}`)
    }
    return found
  })
  expect(small).toEqual([])
})
