/// <reference types="node" />
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, type Page } from '@playwright/test'
/**
 * Screenshots of the onboarding screens for review: `npm run screenshots`. One file per state per
 * size in docs/screenshots/onboarding/, named `<width>x<height>-<state>.png`.
 *
 * The camera screens, loading and the model error are the real app: a script stands in for
 * `getUserMedia` and for the model download. Calibration needs a live face, so it uses the page in
 * tests/harness/calibration.html, which mounts the real CalibrationFlow with a scripted source.
 */
const OUT = resolve(process.cwd(), 'docs/screenshots/onboarding')
const HARNESS = '/tests/harness/calibration.html'
async function shot(page: Page, state: string): Promise<void> {
  mkdirSync(OUT, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 }
  await page.screenshot({ path: resolve(OUT, `${width}x${height}-${state}.png`) })
}
/** Makes getUserMedia fail with a browser error name, or never answer (the prompt left open). */
function failWith(name: string | null): string {
  return `
    const mediaDevices = navigator.mediaDevices || {};
    Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices, configurable: true });
    mediaDevices.getUserMedia = () => ${name === null ? 'new Promise(() => {})' : `Promise.reject(new DOMException('stand in', '${name}'))`};
  `
}
/** A camera that works: a canvas stream. Face tracking is then held up or refused by the route. */
const WORKING_CAMERA = `
  const mediaDevices = navigator.mediaDevices || {};
  Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices, configurable: true });
  mediaDevices.getUserMedia = () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 48;
    c.getContext('2d').fillRect(0, 0, 64, 48);
    return Promise.resolve(c.captureStream(5));
  };
`
async function openCameraScreen(page: Page, script: string): Promise<void> {
  await page.addInitScript(script)
  await page.goto('/')
  await page.getByRole('button', { name: /Start with the camera/ }).first().click()
  await page.locator('[data-screen="camera"]').waitFor()
}
test('camera: intro', async ({ page }) => {
  await openCameraScreen(page, failWith(null))
  await shot(page, 'camera-intro')
})
test('camera: asking', async ({ page }) => {
  await openCameraScreen(page, failWith(null))
  await page.getByRole('button', { name: 'Allow camera' }).click()
  await page.getByRole('status').waitFor()
  await shot(page, 'camera-asking')
})
for (const [state, domError] of [
  ['denied', 'NotAllowedError'],
  ['no-camera', 'NotFoundError'],
  ['in-use', 'NotReadableError'],
  ['unknown', 'AbortError'],
] as const) {
  test(`camera: ${state}`, async ({ page }) => {
    await openCameraScreen(page, failWith(domError))
    await page.getByRole('button', { name: 'Allow camera' }).click()
    await page.getByRole('alert').waitFor()
    await shot(page, `camera-${state}`)
  })
}
test('loading', async ({ page }) => {
  // The model files never arrive, so the loading screen stays up.
  await page.route('**/mediapipe/**', () => undefined)
  await openCameraScreen(page, WORKING_CAMERA)
  await page.getByRole('button', { name: 'Allow camera' }).click()
  await page.locator('[data-screen="loading"]').waitFor()
  await shot(page, 'loading')
})
test('model error', async ({ page }) => {
  await page.route('**/mediapipe/**', (route) => route.abort())
  await openCameraScreen(page, WORKING_CAMERA)
  await page.getByRole('button', { name: 'Allow camera' }).click()
  await page.locator('[data-screen="model-error"]').waitFor({ timeout: 30_000 })
  await shot(page, 'model-error')
})
// ---------------------------------------------------------------------------
// Calibration (harness page)
// ---------------------------------------------------------------------------
type Fake = { yaw: number; pitch: number; faceLost: boolean; wobble: boolean; faceWidthFraction: number; brightness: number }
async function openHarness(page: Page): Promise<void> {
  await page.goto(HARNESS)
  await page.getByRole('heading', { name: 'Camera positioning' }).waitFor()
}
async function setFake(page: Page, patch: Partial<Fake>): Promise<void> {
  await page.evaluate((p) => Object.assign((window as unknown as { __fake: Fake }).__fake, p), patch)
}
async function startDots(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start calibration' }).click()
  await page.locator('[data-step="dot"]').waitFor()
}
const DOT_POSES = [
  { yaw: 0, pitch: 0 },
  { yaw: -10, pitch: -8 },
  { yaw: 10, pitch: -8 },
  { yaw: -10, pitch: 8 },
  { yaw: 10, pitch: 8 },
]
/** Poses just far enough from the centre to count (3 degrees) while the sideways range stays under the 4 degrees needed. */
const SMALL_POSES = [
  { yaw: 0, pitch: 0 },
  { yaw: -1.8, pitch: -2.4 },
  { yaw: 1.8, pitch: -2.4 },
  { yaw: -1.8, pitch: 2.4 },
  { yaw: 1.8, pitch: 2.4 },
]
/** Holds the head at each dot in turn, until the summary shows. */
async function recordAllDots(page: Page, poses: readonly { yaw: number; pitch: number }[]): Promise<void> {
  await startDots(page)
  for (const [i, pose] of poses.entries()) {
    await setFake(page, { yaw: pose.yaw, pitch: pose.pitch })
    if (i < poses.length - 1) {
      await page.locator(`[data-step="dot"][data-dot-index="${i + 1}"]`).waitFor({ timeout: 15_000 })
    }
  }
  await page.locator('[data-step="summary"]').waitFor({ timeout: 15_000 })
}
test('calibration: positioning, good', async ({ page }) => {
  await openHarness(page)
  await page.locator('[data-quality]', { hasText: 'Good' }).waitFor()
  await page.waitForTimeout(400)
  await shot(page, 'positioning-good')
})
test('calibration: positioning, move closer', async ({ page }) => {
  await openHarness(page)
  await setFake(page, { faceWidthFraction: 0.1 })
  await page.locator('[data-quality]', { hasText: 'Move closer' }).waitFor()
  await page.waitForTimeout(400)
  await shot(page, 'positioning-move-closer')
})
test('calibration: dot with the ring part full', async ({ page }) => {
  await openHarness(page)
  await startDots(page)
  // Wait until the ring is between a third and two thirds full, then photograph it.
  await page.waitForFunction(() => {
    const arc = document.querySelector('[data-dot-ring-arc]')
    if (!arc) return false
    const length = Number(arc.getAttribute('stroke-dasharray'))
    const shown = 1 - Number(arc.getAttribute('stroke-dashoffset')) / length
    return shown > 0.35 && shown < 0.65
  }, undefined, { polling: 'raf' })
  await shot(page, 'dot-holding')
})
test('calibration: dot, face lost', async ({ page }) => {
  await openHarness(page)
  await setFake(page, { faceLost: true })
  await startDots(page)
  await page.locator('[data-dot-status]', { hasText: "I can't see your face" }).waitFor()
  await page.waitForTimeout(500)
  await shot(page, 'dot-face-lost')
})
test('calibration: dot, the 10 second hint', async ({ page }) => {
  // A fake clock, so ten seconds pass at once. The head keeps moving, so the dot is never reached.
  await page.clock.install()
  await openHarness(page)
  await setFake(page, { wobble: true })
  await startDots(page)
  await page.clock.runFor(11_000)
  await page.locator('[data-dot-status]', { hasText: 'Turn a little further toward the dot.' }).waitFor()
  await shot(page, 'dot-hint')
})
test('calibration: summary, ready', async ({ page }) => {
  await openHarness(page)
  await recordAllDots(page, DOT_POSES)
  await shot(page, 'summary-ready')
})
test('calibration: summary, movement too small', async ({ page }) => {
  await openHarness(page)
  await recordAllDots(page, SMALL_POSES)
  await page.getByRole('alert').waitFor()
  await shot(page, 'summary-too-small')
})
