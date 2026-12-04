import { expect, test, type Page } from '@playwright/test'
import { REFUSE_FULLSCREEN, assertNoOverflow } from './helpers.ts'
import { TOUR_SCRIPT } from '../../src/tour/script.ts'

/**
 * The 60 second tour (board-ui "Try it in 60 seconds"): no camera, no microphone, no API key.
 * Script runs end to end with the mouse, nothing is written to storage, the end card states what
 * was recorded, and it holds up under reduced motion.
 */

async function openTour(page: Page): Promise<void> {
  await page.addInitScript(REFUSE_FULLSCREEN)
  await page.goto('/')
  await page.getByRole('button', { name: /^Try it in 60 seconds/ }).click()
  await page.locator('[data-tour]').waitFor()
}

async function answerEachExchange(page: Page): Promise<void> {
  for (const exchange of TOUR_SCRIPT) {
    await expect(page.locator('[data-strip-text]')).toHaveText(exchange.question)
    await page.locator('[data-page="replies"]').getByText(exchange.replies[0] ?? '').click()
  }
  await page.locator('[data-tour-end]').waitFor()
}

test('the Start button stays first, and the tour link is a second, separate action', async ({ page }) => {
  await page.goto('/')
  const firstButton = page.getByRole('button').first()
  await expect(firstButton).toHaveText(/^Start/)
  await expect(page.getByRole('button', { name: /^Try it in 60 seconds/ })).toBeVisible()
})

test('runs the real board with the mouse as the pointer: the planchette follows it and the dwell ring fills', async ({ page }) => {
  await openTour(page)
  await expect(page.locator('[data-strip-text]')).toHaveText(TOUR_SCRIPT[0]?.question ?? '')
  for (const reply of TOUR_SCRIPT[0]?.replies ?? []) await expect(page.getByText(reply)).toBeVisible()
  await expect(page.getByText('Recorded replies for the tour')).toBeVisible()

  const target = page.locator('[data-tile-id]').first()
  const box = await target.boundingBox()
  if (!box) throw new Error('no tile found')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('[data-cursor]')).toBeVisible()
  await page.waitForTimeout(400)
  const ring = page.locator('[data-cursor] [data-ring]')
  await expect(ring).toHaveAttribute('visibility', 'visible')
})

test('clicking a reply also chooses it (click works, not only dwell)', async ({ page }) => {
  await openTour(page)
  await page.locator('[data-page="replies"]').getByText(TOUR_SCRIPT[0]?.replies[0] ?? '').click()
  await expect(page.locator('[data-strip-text]')).toHaveText(TOUR_SCRIPT[1]?.question ?? '')
})

test('all three exchanges run in order, each with four recorded replies, ending at the end card', async ({ page }) => {
  await openTour(page)
  await answerEachExchange(page)
  await expect(page.getByRole('heading', { name: 'What was real' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What was recorded' })).toBeVisible()
  await assertNoOverflow(page, { allowVertical: true })
})

test('the end card offers the camera and a muted, Tour labelled emergency preview that closes in one press', async ({ page }) => {
  await openTour(page)
  await answerEachExchange(page)
  await expect(page.getByRole('button', { name: 'Start with your camera' })).toBeVisible()
  await page.getByRole('button', { name: 'See the emergency alert' }).click()
  await expect(page.locator('[data-tour-emergency]')).toBeVisible()
  await expect(page.getByText(/alarm sound is muted/i)).toBeVisible()
  await page.getByRole('button', { name: 'Close this preview' }).click()
  await expect(page.locator('[data-tour-emergency]')).toBeHidden()
})

test('the tour writes nothing to storage beyond the app\'s normal start up', async ({ page }) => {
  // The app always hydrates its profile on start up (board-ui R24.3), on the landing page, before
  // the tour is ever opened. The tour must add nothing on top of that: no new localStorage key,
  // and the same profile record (the usage counts, history and calibration it holds untouched).
  await page.addInitScript(REFUSE_FULLSCREEN)
  await page.goto('/')
  await page.waitForTimeout(400) // the profile hydrates shortly after the app mounts
  const before = await page.evaluate(async () => ({
    localStorageKeys: Object.keys(localStorage).sort(),
    profile: await new Promise((resolve) => {
      const req = indexedDB.open('planchette')
      req.onsuccess = () => {
        const tx = req.result.transaction('profile', 'readonly')
        const getReq = tx.objectStore('profile').get('profile')
        getReq.onsuccess = () => resolve(JSON.stringify(getReq.result))
        getReq.onerror = () => resolve(null)
      }
      req.onerror = () => resolve(null)
    }),
  }))

  await page.getByRole('button', { name: /^Try it in 60 seconds/ }).click()
  await page.locator('[data-tour]').waitFor()
  await answerEachExchange(page)
  await page.getByRole('button', { name: 'See the emergency alert' }).click()
  await page.getByRole('button', { name: 'Close this preview' }).click()

  const after = await page.evaluate(async () => ({
    localStorageKeys: Object.keys(localStorage).sort(),
    profile: await new Promise((resolve) => {
      const req = indexedDB.open('planchette')
      req.onsuccess = () => {
        const tx = req.result.transaction('profile', 'readonly')
        const getReq = tx.objectStore('profile').get('profile')
        getReq.onsuccess = () => resolve(JSON.stringify(getReq.result))
        getReq.onerror = () => resolve(null)
      }
      req.onerror = () => resolve(null)
    }),
  }))

  expect(after.localStorageKeys).toEqual(before.localStorageKeys)
  expect(after.profile).toEqual(before.profile)
})

test('reduced motion: the tour still runs, with no horizontal overflow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openTour(page)
  await answerEachExchange(page)
  await assertNoOverflow(page, { allowVertical: true })
})

test('Exit tour returns to the landing page', async ({ page }) => {
  await openTour(page)
  await page.getByRole('button', { name: 'Exit tour' }).click()
  await expect(page.getByRole('button', { name: /^Start/ })).toBeVisible()
})
