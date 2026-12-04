/// <reference types="node" />
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, type Page } from '@playwright/test'
/**
 * Screenshots of the settings dialog for review (board-ui task 25): `npm run screenshots`. One file
 * per state per size in docs/screenshots/settings/, named `<width>x<height>-<state>.png`. Each of the
 * six sections and Leave is shown with its heading at the top of the dialog body.
 */
const OUT = resolve(process.cwd(), 'docs/screenshots/settings')
const RECOGNITION_STUB = `
  class FakeRecognition { start() {} stop() {} abort() {} }
  window.webkitSpeechRecognition = FakeRecognition;
  window.SpeechRecognition = FakeRecognition;
`
/** A few voices, so the voice picker has names to show in a browser with no speech engine. */
const VOICES_STUB = `
  const voices = [
    { name: 'Microsoft Heera', lang: 'en-IN', voiceURI: 'heera', localService: true, default: true },
    { name: 'Microsoft Ravi', lang: 'en-IN', voiceURI: 'ravi', localService: true, default: false },
    { name: 'Microsoft Swara', lang: 'hi-IN', voiceURI: 'swara', localService: true, default: false },
  ];
  const fake = { speak() {}, cancel() {}, getVoices() { return voices; }, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
`
/** Storage the browser refuses, so the profile can only live in memory. */
const BLOCKED_STORAGE = `
  Object.defineProperty(window, 'indexedDB', { get() { throw new Error('blocked'); }, configurable: true });
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); }, configurable: true });
`
async function openSettings(page: Page, init = ''): Promise<void> {
  await page.addInitScript(RECOGNITION_STUB + VOICES_STUB + init)
  await page.goto('/')
  await page.getByRole('button', { name: /^Start/ }).click()
  await page.getByRole('button', { name: 'Use the mouse instead' }).click()
  await page.locator('[data-strip]').waitFor()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('dialog', { name: 'Settings' }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  // The pointer rests on the Done button's corner, off the controls, so no hover ring shows.
  await page.mouse.move(2, 2)
}
async function shot(page: Page, state: string): Promise<void> {
  mkdirSync(OUT, { recursive: true })
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 }
  await page.screenshot({ path: resolve(OUT, `${width}x${height}-${state}.png`) })
}
/** Scrolls the dialog body so a section's heading is at the top. */
async function scrollToSection(page: Page, title: string): Promise<void> {
  await page.evaluate((name) => {
    const body = document.querySelector<HTMLElement>('.settings-body')
    const section = document.querySelector<HTMLElement>(`section[aria-label="${name}"]`)
    if (body && section) body.scrollTop = section.offsetTop - 12
  }, title)
}
const SECTIONS = [
  ['how-to-choose', 'How to choose'],
  ['voice', 'Voice'],
  ['listening-and-replies', 'Listening and replies'],
  ['emergency-signal', 'Emergency signal'],
  ['about-the-speaker', 'About the speaker'],
  ['camera-and-tracking', 'Camera and tracking'],
  ['leave', 'Leave'],
] as const
for (const [state, title] of SECTIONS) {
  test(`settings: ${title}`, async ({ page }) => {
    await openSettings(page)
    if (state === 'about-the-speaker') {
      await page.getByLabel('Name', { exact: true }).fill('Ravi')
      await page.getByLabel('People in their life').fill('Asha (daughter), Dr Mehta')
      await page.getByLabel('Things they love').fill('cricket, masala chai')
    }
    await scrollToSection(page, title)
    await shot(page, state)
  })
}
test('settings: Hindi chosen, so the voice list changes', async ({ page }) => {
  await openSettings(page)
  await page.getByRole('radio', { name: 'हिन्दी' }).click()
  await scrollToSection(page, 'Voice')
  await page.mouse.move(2, 2)
  await shot(page, 'voice-hindi')
})
test('settings: storage blocked notice', async ({ page }) => {
  await openSettings(page, BLOCKED_STORAGE)
  await page.locator('[data-storage-notice]').waitFor()
  await shot(page, 'storage-blocked')
})
