/// <reference types="node" />
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, type Page } from '@playwright/test'

/**
 * Screenshots of the talking board for review, by the mouse path (no camera):
 * `npm run screenshots`. One file per state per size in docs/screenshots/board/, named
 * `<width>x<height>-<state>.png`. The sizes are the three projects in playwright.screenshots.config.ts.
 */
const OUT = resolve(process.cwd(), 'docs/screenshots/board')

/** Headless Chromium has no speech recognition. A stub lets the board show its microphone as listening. */
const RECOGNITION_STUB = `
  class FakeRecognition {
    start() {}
    stop() {}
    abort() {}
  }
  window.webkitSpeechRecognition = FakeRecognition;
  window.SpeechRecognition = FakeRecognition;
`

/** A speech engine that starts a sentence and never finishes it, so the speaking state stays on screen. */
const SLOW_SPEECH_STUB = `
  const fake = {
    current: null,
    speak(utterance) { this.current = utterance; setTimeout(() => utterance.onstart && utterance.onstart({}), 0); },
    cancel() { const u = this.current; this.current = null; if (u && u.onerror) u.onerror({ error: 'canceled' }); },
    getVoices() { return []; },
    addEventListener() {},
    removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
`

/** A slow dwell (3 s), so a half full ring can be photographed. Written the way an older version saved it. */
function seedSettings(settings: Record<string, unknown>): string {
  return `localStorage.setItem('planchette:settings:v1', ${JSON.stringify(JSON.stringify({ dwellMs: 3000, ...settings }))});`
}

const QUESTION = 'Would you like some tea, or shall I open the window?'
const SMART_REPLIES = [
  'Tea, please, with a little milk and no sugar.',
  'Yes, open the window a little. It is warm in here.',
  'Not just now, thank you. Could you sit with me a while?',
  'Ask Asha to make it. She knows how I like it.',
]

async function startBoard(page: Page, settings: Record<string, unknown> = {}, extraInit = ''): Promise<void> {
  // Start asks for full screen (R4.5); refuse it so the Full screen tile looks as it does in a normal window.
  const refuseFullscreen = `Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('refused')) };`
  await page.addInitScript(refuseFullscreen + RECOGNITION_STUB + seedSettings(settings) + extraInit)
  await page.goto('/')
  // R5.3: one Start button on the landing page; the mouse path is on the camera screen.
  await page.getByRole('button', { name: /^Start/ }).click()
  await page.getByRole('button', { name: 'Use the mouse instead' }).click()
  await page.locator('[data-strip]').waitFor()
  await page.evaluate(() => document.fonts.ready)
}

async function partnerSays(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: 'Type', exact: true }).click()
  await page.getByRole('dialog').getByRole('textbox').fill(text)
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  // Dwell would choose the Type tile again if the pointer stayed on it, so rest on the history strip.
  const { width, height } = page.viewportSize() ?? { width: 1366, height: 768 }
  await page.mouse.move(width * 0.3, height - 24)
}

/** Rests the pointer on a tile, so its ring and progress bar show. It sits low and to the right, off the tile's text. */
async function pointAt(page: Page, tileId: string): Promise<void> {
  const box = await page.locator(`[data-tile-id="${tileId}"]`).boundingBox()
  if (!box) throw new Error(`tile ${tileId} not found`)
  await page.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.68)
}

async function routeSmartReplies(page: Page, delayMs = 0): Promise<void> {
  await page.route('**/api/suggest', async (route) => {
    if (delayMs) await new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs))
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ replies: SMART_REPLIES }) })
  })
}

async function shot(page: Page, state: string): Promise<void> {
  mkdirSync(OUT, { recursive: true })
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 }
  await page.screenshot({ path: resolve(OUT, `${width}x${height}-${state}.png`) })
}

test('replies page', async ({ page }) => {
  await routeSmartReplies(page)
  await startBoard(page)
  await partnerSays(page, QUESTION)
  await page.getByText(SMART_REPLIES[1] ?? '').waitFor()
  await pointAt(page, 'reply-1')
  await page.waitForTimeout(1300)
  await shot(page, 'replies')
})

test('loading state', async ({ page }) => {
  await routeSmartReplies(page, 5000)
  await startBoard(page)
  await partnerSays(page, QUESTION)
  await page.locator('[data-chip="thinking"]').waitFor()
  await page.waitForTimeout(400)
  await shot(page, 'loading')
})

test('offline state', async ({ page, context }) => {
  await startBoard(page)
  await context.setOffline(true)
  await partnerSays(page, QUESTION)
  await page.locator('[data-chip="network"]').waitFor()
  await pointAt(page, 'reply-0')
  await page.waitForTimeout(900)
  await shot(page, 'offline')
})

test('letter board', async ({ page }) => {
  await startBoard(page)
  await page.getByRole('button', { name: 'Spell', exact: true }).click()
  for (const letter of ['H', 'E', 'L']) await page.locator(`[data-tile-id="key-${letter}"]`).click()
  await page.locator('[data-tile-id="predict-0"]').waitFor()
  await pointAt(page, 'key-P')
  await page.waitForTimeout(900)
  await shot(page, 'letter-board')
})

test('quick needs', async ({ page }) => {
  await startBoard(page)
  await page.getByRole('button', { name: 'Needs', exact: true }).click()
  await page.locator('[data-page="needs"]').waitFor()
  await pointAt(page, 'need-water')
  await page.waitForTimeout(900)
  await shot(page, 'quick-needs')
})

test('speaking state', async ({ page }) => {
  await startBoard(page, {}, SLOW_SPEECH_STUB)
  await page.locator('[data-tile-id="reply-1"]').click()
  await page.locator('[data-speaking-bars]').waitFor()
  const { width, height } = page.viewportSize() ?? { width: 1366, height: 768 }
  await page.mouse.move(width * 0.3, height - 24)
  await page.waitForTimeout(500)
  await shot(page, 'speaking')
})

test('glance mode', async ({ page }) => {
  await startBoard(page, { mode: 'glance' })
  await page.locator('[data-page="glance"]').waitFor()
  await pointAt(page, 'glance-tr')
  await page.waitForTimeout(1200)
  await shot(page, 'glance')
})
