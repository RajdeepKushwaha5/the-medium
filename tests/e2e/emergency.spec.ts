import { expect, test, type Page } from '@playwright/test'
import { assertNoOverflow, collectRequests, startBoardByMouse } from './helpers.ts'
/**
 * The emergency alert (board-ui R17) is the most important screen in the app. These tests run it
 * with the network off, and check that one press stops it and that the head pointer cannot.
 */
/** Counts the alarm tone starting and records every sentence sent to the speech engine. */
const SPIES = `
  window.__oscStarts = 0;
  window.__spoken = [];
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (Ctx) {
    const create = Ctx.prototype.createOscillator;
    Ctx.prototype.createOscillator = function () {
      const osc = create.call(this);
      const start = osc.start.bind(osc);
      osc.start = (...args) => { window.__oscStarts += 1; return start(...args); };
      return osc;
    };
  }
  const fake = {
    speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend({}), 0); },
    cancel() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
`
const alert = (page: Page) => page.getByRole('alertdialog')
const stopButton = (page: Page) => page.getByRole('button', { name: /Stop the alarm/ })
async function openBoardOffline(page: Page): Promise<void> {
  await startBoardByMouse(page, { cloudSuggestions: false }, SPIES)
  // From here on the browser has no network at all.
  await page.context().setOffline(true)
}
async function callForHelp(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Call for help/ }).click()
  await alert(page).waitFor()
}
test.afterEach(async ({ context }) => {
  await context.setOffline(false)
})
test('with no network the alert covers the screen, the alarm sounds and the call for help is spoken', async ({ page }) => {
  await openBoardOffline(page)
  const requests = collectRequests(page)
  await callForHelp(page)
  await expect(page.getByRole('heading', { name: 'HELP NEEDED' })).toBeVisible()
  await expect(stopButton(page)).toBeFocused()
  expect(await page.evaluate(() => (window as unknown as { __oscStarts: number }).__oscStarts)).toBeGreaterThan(0)
  const spoken = await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
  expect(spoken.length).toBeGreaterThanOrEqual(1)
  expect(spoken[0]).toContain('Help, please')
  expect(requests.urls()).toEqual([])
})
test('the call for help is spoken again every 6 seconds, still with no network', async ({ page }) => {
  test.setTimeout(30_000)
  await openBoardOffline(page)
  await callForHelp(page)
  await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.length), { timeout: 10_000 }).toBeGreaterThanOrEqual(2)
})
test('the alert fits the window, and the stop button is at least 160 px tall', async ({ page }) => {
  await openBoardOffline(page)
  await callForHelp(page)
  await assertNoOverflow(page)
  const box = await stopButton(page).boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(160)
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(120)
  const viewport = page.viewportSize()
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(viewport?.height ?? 0)
})
test('one click on the stop button ends the alert', async ({ page }) => {
  await openBoardOffline(page)
  await callForHelp(page)
  await stopButton(page).click()
  await expect(alert(page)).toHaveCount(0)
})
test('one press of Enter, or of Space, on the focused stop button ends the alert', async ({ page }) => {
  await openBoardOffline(page)
  await callForHelp(page)
  await page.keyboard.press('Enter')
  await expect(alert(page)).toHaveCount(0)
  await page.getByRole('button', { name: /Call for help/ }).focus()
  await page.keyboard.press('Enter')
  await alert(page).waitFor()
  await page.keyboard.press('Space')
  await expect(alert(page)).toHaveCount(0)
})
test('the head pointer cannot end it: resting on the stop button for 3 seconds does nothing', async ({ page }) => {
  await openBoardOffline(page)
  await callForHelp(page)
  const box = await stopButton(page).boundingBox()
  if (!box) throw new Error('no stop button')
  // The mouse path chooses by dwell, like the head. A dwell on this button must not clear the alert.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.move(box.x + box.width / 2 + 4, box.y + box.height / 2 + 4)
  await page.waitForTimeout(3000)
  await expect(alert(page)).toBeVisible()
  expect(await page.locator('[data-emergency] [data-tile-id]').count()).toBe(0)
})
test('Escape does not end it', async ({ page }) => {
  await openBoardOffline(page)
  await callForHelp(page)
  await page.keyboard.press('Escape')
  await expect(alert(page)).toBeVisible()
})
test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('the background does not change over 3 seconds (R17.3)', async ({ page }) => {
    await openBoardOffline(page)
    await callForHelp(page)
    const colour = (): Promise<string> => alert(page).evaluate((el) => getComputedStyle(el).backgroundColor)
    const first = await colour()
    await page.waitForTimeout(3000)
    expect(await colour()).toBe(first)
  })
})
