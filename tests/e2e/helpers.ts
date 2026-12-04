import { expect, type Page } from '@playwright/test'

/** Opens one state of the dev-only gallery (board-ui R25.1). */
export async function gotoState(page: Page, id: string): Promise<void> {
  await page.goto(`/gallery?state=${encodeURIComponent(id)}`)
}

export interface TargetBox {
  /** Accessible name or tile id, for failure messages. */
  name: string
  width: number
  height: number
}

/** Selectors for everything a person can choose (accessibility.md: 120 px minimum). */
export const TARGET_SELECTOR = [
  'button',
  '[role=button]',
  '[role=switch]',
  '[data-tile-id]',
  'a[href]',
  'select',
].join(',')

/** Measures every visible selectable element on the page. */
export async function listTargets(page: Page): Promise<TargetBox[]> {
  return page.$$eval(TARGET_SELECTOR, (nodes) =>
    nodes
      .map((node) => {
        const el = node as HTMLElement
        const rect = el.getBoundingClientRect()
        const style = window.getComputedStyle(el)
        const visible = rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
        return {
          visible,
          name: el.getAttribute('aria-label') ?? el.dataset['tileId'] ?? (el.textContent ?? '').trim().slice(0, 40),
          width: rect.width,
          height: rect.height,
        }
      })
      .filter((t) => t.visible)
      .map(({ name, width, height }) => ({ name, width, height })),
  )
}

/** Fails when the document scrolls horizontally, and vertically unless `allowVertical` is set. */
export async function assertNoOverflow(page: Page, options: { allowVertical?: boolean } = {}): Promise<void> {
  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }))
  expect(sizes.scrollWidth, 'horizontal overflow').toBeLessThanOrEqual(sizes.innerWidth)
  if (!options.allowVertical) {
    expect(sizes.scrollHeight, 'vertical overflow').toBeLessThanOrEqual(sizes.innerHeight)
  }
}

/** Records the origin of every request the page makes. Call before navigating. */
export function collectRequests(page: Page): { origins: () => string[]; urls: () => string[] } {
  const urls: string[] = []
  page.on('request', (request) => {
    urls.push(request.url())
  })
  return {
    urls: () => [...urls],
    origins: () => [
      ...new Set(
        urls
          .filter((u) => !u.startsWith('data:') && !u.startsWith('blob:'))
          .map((u) => new URL(u).origin),
      ),
    ],
  }
}

/** Old localStorage entry the app migrates on start: a simple way to start the board with settings. */
function seedSettingsScript(settings: Record<string, unknown>): string {
  return `if (!sessionStorage.getItem('seeded')) { localStorage.setItem('planchette:settings:v1', ${JSON.stringify(JSON.stringify(settings))}); sessionStorage.setItem('seeded', '1') }`
}

/**
 * Start asks for full screen (R4.5). Headless Chromium grants it, which would change the Full screen
 * tile to Leave full screen. These tests are about the board, so the browser refuses, as many do;
 * the app treats a refusal as nothing (R4.5).
 */
export const REFUSE_FULLSCREEN = `Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('refused')) };`

/** Opens the board by the mouse path (no camera). Settings are written the way an older version saved them. */
export async function startBoardByMouse(page: Page, settings: Record<string, unknown> = {}, extraInit = ''): Promise<void> {
  await page.addInitScript(REFUSE_FULLSCREEN + seedSettingsScript(settings) + extraInit)
  await page.goto('/')
  // R5.3: one Start button on the landing page; the mouse path is on the camera screen.
  await page.getByRole('button', { name: /^Start/ }).click()
  await page.getByRole('button', { name: 'Use the mouse instead' }).click()
  await page.locator('[data-strip], [data-page="spell"]').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
}

/** Types what the partner said through the Type tile, and rests the pointer where it chooses nothing. */
export async function partnerSaysByTyping(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: 'Type', exact: true }).click()
  await page.getByRole('dialog').getByRole('textbox').fill(text)
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  const { width, height } = page.viewportSize() ?? { width: 1366, height: 768 }
  await page.mouse.move(width * 0.3, height - 24)
}

export interface Box {
  name: string
  x: number
  y: number
  width: number
  height: number
}

/** Every visible tile and button with its box, for layout checks. */
export async function listBoxes(page: Page): Promise<Box[]> {
  return page.$$eval('button, [role=button], [data-tile-id]', (nodes) =>
    nodes
      .map((node) => {
        const el = node as HTMLElement
        const rect = el.getBoundingClientRect()
        const style = window.getComputedStyle(el)
        return {
          visible: rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none',
          name: el.dataset['tileKey'] ?? el.dataset['tileId'] ?? el.getAttribute('aria-label') ?? (el.textContent ?? '').trim().slice(0, 30),
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        }
      })
      .filter((b) => b.visible)
      .map(({ name, x, y, width, height }) => ({ name, x, y, width, height })),
  )
}

/** Tiles whose own content is cut off (text or icon taller or wider than the tile). */
export async function clippedTiles(page: Page): Promise<string[]> {
  return page.$$eval('.tile', (nodes) =>
    nodes
      .filter((node) => {
        const el = node as HTMLElement
        const content = el.querySelector<HTMLElement>('.tile-content')
        if (!content || el.getBoundingClientRect().width === 0) return false
        const tile = el.getBoundingClientRect()
        const inner = content.getBoundingClientRect()
        return inner.height > tile.height + 1 || inner.width > tile.width + 1
      })
      .map((node) => (node as HTMLElement).dataset['tileKey'] ?? 'tile'),
  )
}