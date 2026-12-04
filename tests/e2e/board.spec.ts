import { expect, test, type Page } from '@playwright/test'
import { assertNoOverflow, clippedTiles, listBoxes, partnerSaysByTyping, startBoardByMouse, type Box } from './helpers.ts'

/**
 * The talking board by the mouse path, at the five sizes of playwright.config.ts: nothing scrolls,
 * nothing overflows, every target is at least 120 px, no tile cuts its own content off, and the
 * tiles are the size design.md section 5.2 says. (Gallery wide checks come with task 31.)
 */
const MIN = 120
const TOLERANCE = 2

/** design.md section 5.2, by viewport "width x height". */
const GEOMETRY: Record<string, { reply: [number, number]; need: [number, number]; rail: [number, number]; spellColumns: number }> = {
  '1366x768': { reply: [521, 246], need: [343, 160], rail: [132, 139], spellColumns: 10 },
  '1920x1080': { reply: [736, 336], need: [485, 219], rail: [168, 190], spellColumns: 10 },
  '1024x768': { reply: [350, 246], need: [229, 160], rail: [132, 139], spellColumns: 7 },
  '1366x657': { reply: [543, 213], need: [359, 139], rail: [120, 122], spellColumns: 10 },
  '1024x720': { reply: [372, 244], need: [245, 160], rail: [120, 134], spellColumns: 7 },
}

function sizeKey(page: Page): string {
  const v = page.viewportSize()
  return `${v?.width}x${v?.height}`
}

function find(boxes: Box[], key: string): Box {
  const box = boxes.find((b) => b.name === key)
  if (!box) throw new Error(`no tile ${key}`)
  return box
}

async function checkFits(page: Page): Promise<void> {
  await assertNoOverflow(page)
  const view = page.viewportSize()
  const boxes = await listBoxes(page)
  expect(boxes.length).toBeGreaterThan(0)
  for (const b of boxes) {
    if (b.name === 'Show replies' || b.name === 'Cancel') continue
    expect(Math.min(b.width, b.height), `${b.name} is ${b.width} x ${b.height}`).toBeGreaterThanOrEqual(MIN - 0.5)
    // A hovered tile grows by 2 percent and a ring is drawn outside it, so allow a few pixels.
    expect(b.x, `${b.name} left edge`).toBeGreaterThanOrEqual(-4)
    expect(b.y, `${b.name} top edge`).toBeGreaterThanOrEqual(-4)
    expect(b.x + b.width, `${b.name} right edge`).toBeLessThanOrEqual((view?.width ?? 0) + 4)
    expect(b.y + b.height, `${b.name} bottom edge`).toBeLessThanOrEqual((view?.height ?? 0) + 4)
  }
  expect(await clippedTiles(page)).toEqual([])
}

function near(actual: number, expected: number, label: string): void {
  expect(Math.abs(actual - expected), `${label}: ${actual} vs ${expected}`).toBeLessThanOrEqual(TOLERANCE)
}

/** Keeps the pointer where it chooses nothing, so no tile is hovered and grown. */
async function rest(page: Page): Promise<void> {
  const v = page.viewportSize() ?? { width: 1366, height: 768 }
  await page.mouse.move(v.width * 0.3, v.height - 24)
}

test('the clipping check does catch a tile whose content is too big', async ({ page }) => {
  await startBoardByMouse(page)
  expect(await clippedTiles(page)).toEqual([])
  await page.addStyleTag({ content: '.t-key-label { font-size: 90px !important; }' })
  expect((await clippedTiles(page)).length).toBeGreaterThan(0)
})

test.describe('replies page', () => {
  test('fits, and the tiles are the designed size', async ({ page }) => {
    await startBoardByMouse(page)
    await rest(page)
    await checkFits(page)
    const g = GEOMETRY[sizeKey(page)]
    const boxes = await listBoxes(page)
    for (let i = 0; i < 4; i += 1) {
      const reply = find(boxes, `reply-${i}`)
      near(reply.width, g?.reply[0] ?? 0, `reply-${i} width`)
      near(reply.height, g?.reply[1] ?? 0, `reply-${i} height`)
    }
    for (const id of ['nav-replies', 'nav-needs', 'nav-spell', 'nav-repeat', 'nav-help', 'ctl-mic', 'ctl-type', 'ctl-cloud', 'ctl-fullscreen', 'ctl-settings']) {
      const tile = find(boxes, id)
      near(tile.width, g?.rail[0] ?? 0, `${id} width`)
      near(tile.height, g?.rail[1] ?? 0, `${id} height`)
    }
  })

  test('has the ten rail tiles in order, with the current page marked', async ({ page }) => {
    await startBoardByMouse(page)
    const nav = page.getByRole('navigation', { name: 'Board pages' })
    await expect(nav.getByRole('button')).toHaveText([/Replies/, /Needs/, /Spell/, /Say again/, /Call for help/])
    await expect(page.getByRole('region', { name: 'Caregiver controls' }).getByRole('button')).toHaveText([
      /Mic/,
      /Type/,
      /Smart replies/,
      /Full screen/,
      /Settings/,
    ])
    await expect(nav.getByRole('button', { name: 'Replies' })).toHaveAttribute('aria-current', 'page')
  })

  test('fits with the longest partner sentence and the longest replies', async ({ page }) => {
    await page.route('**/api/suggest', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ replies: ['Yes, please, and could you also bring the blue blanket from the chair by the window?', 'No thank you, I would rather rest for a while now.', 'Ask Asha to come and sit with me, please. I miss her.', 'What a lovely surprise, thank you for coming all this way to see me.'] }),
      }),
    )
    await startBoardByMouse(page)
    await partnerSaysByTyping(page, 'Good morning, Ravi. '.repeat(20).trim().slice(0, 400))
    await page.getByText(/blue blanket/).waitFor()
    await checkFits(page)
  })

  test('fits in Hindi', async ({ page }) => {
    await startBoardByMouse(page, { language: 'hi', cloudSuggestions: false })
    await rest(page)
    await checkFits(page)
  })
})

test.describe('quick needs', () => {
  test('fit, and are the designed size', async ({ page }) => {
    await startBoardByMouse(page)
    await page.getByRole('button', { name: 'Needs', exact: true }).click()
    await rest(page)
    await checkFits(page)
    const g = GEOMETRY[sizeKey(page)]
    const boxes = await listBoxes(page)
    const needs = boxes.filter((b) => b.name.startsWith('need-'))
    expect(needs).toHaveLength(9)
    for (const n of needs) {
      near(n.width, g?.need[0] ?? 0, `${n.name} width`)
      near(n.height, g?.need[1] ?? 0, `${n.name} height`)
    }
  })

  test('fit in Hindi', async ({ page }) => {
    await startBoardByMouse(page, { language: 'hi', cloudSuggestions: false })
    await page.getByRole('button', { name: 'Needs', exact: true }).click()
    await rest(page)
    await checkFits(page)
  })
})

test.describe('letter board', () => {
  test('fits with every key 120 px or more, in the designed grid', async ({ page }) => {
    await startBoardByMouse(page)
    await page.getByRole('button', { name: 'Spell', exact: true }).click()
    await page.locator('[data-page="spell"]').waitFor()
    await rest(page)
    await checkFits(page)
    const g = GEOMETRY[sizeKey(page)]
    await expect(page.locator('[data-page="spell"]')).toHaveAttribute('data-columns', String(g?.spellColumns))
    const boxes = await listBoxes(page)
    const letters = boxes.filter((b) => /^key-[A-Z]$/.test(b.name))
    expect(letters).toHaveLength(26)
    for (const key of ['key-space', 'key-delete', 'key-back', 'key-more', 'key-speak']) expect(find(boxes, key)).toBeTruthy()
    // The rail and the history are not on this page.
    expect(boxes.some((b) => b.name === 'nav-replies')).toBe(false)
  })

  test('fits with word predictions and a long message', async ({ page }) => {
    await startBoardByMouse(page)
    await page.getByRole('button', { name: 'Spell', exact: true }).click()
    for (const l of ['H', 'E', 'L']) await page.locator(`[data-tile-id="key-${l}"]`).click()
    await rest(page)
    await expect(page.locator('[data-tile-id="predict-0"]')).toBeVisible()
    await checkFits(page)
    for (let i = 0; i < 40; i += 1) await page.locator('[data-tile-id="key-W"]').click()
    await rest(page)
    await checkFits(page)
  })

  test('fits on the symbols page', async ({ page }) => {
    await startBoardByMouse(page)
    await page.getByRole('button', { name: 'Spell', exact: true }).click()
    await page.locator('[data-tile-id="key-more"]').click()
    await page.locator('[data-page="spell-symbols"]').waitFor()
    await rest(page)
    await checkFits(page)
  })
})

test.describe('glance mode', () => {
  test('fits with four targets and the caregiver tiles in the strip', async ({ page }) => {
    await startBoardByMouse(page, { mode: 'glance' })
    await page.locator('[data-page="glance"]').waitFor()
    await rest(page)
    await checkFits(page)
    const boxes = await listBoxes(page)
    for (const id of ['glance-tl', 'glance-tr', 'glance-bl', 'glance-br']) expect(find(boxes, id)).toBeTruthy()
    for (const id of ['ctl-mic', 'ctl-type', 'ctl-cloud', 'ctl-fullscreen', 'ctl-settings']) expect(find(boxes, id).height).toBeGreaterThanOrEqual(MIN - 0.5)
    await expect(page.locator('[data-glance-rest]')).toBeVisible()
    // The caregiver tiles sit inside the strip, not cut off by its edge.
    const strip = await page.locator('[data-strip]').boundingBox()
    for (const id of ['ctl-mic', 'ctl-type', 'ctl-cloud', 'ctl-fullscreen', 'ctl-settings']) {
      const tile = find(boxes, id)
      expect(tile.y, `${id} top`).toBeGreaterThanOrEqual((strip?.y ?? 0) - 0.5)
      expect(tile.y + tile.height, `${id} bottom`).toBeLessThanOrEqual((strip?.y ?? 0) + (strip?.height ?? 0) + 0.5)
    }
  })

  test('keeps the caregiver tiles away from head gestures (no tile id for hit testing)', async ({ page }) => {
    await startBoardByMouse(page, { mode: 'glance' })
    await expect(page.locator('[data-tile-id^="ctl-"]')).toHaveCount(0)
    await expect(page.locator('[data-tile-id^="glance-"]')).toHaveCount(4)
  })
})

test.describe('states', () => {
  test('speaking: the sentence is large, Stop replaces Say again, and it fits', async ({ page }) => {
    await startBoardByMouse(
      page,
      {},
      `const fake = { current: null, speak(u) { this.current = u; setTimeout(() => u.onstart && u.onstart({}), 0) }, cancel() { const u = this.current; this.current = null; if (u && u.onerror) u.onerror({ error: 'canceled' }) }, getVoices() { return [] }, addEventListener() {}, removeEventListener() {} }; Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true })`,
    )
    await page.locator('[data-tile-id="reply-0"]').click()
    await expect(page.locator('[data-speaking-bars]')).toBeVisible()
    await rest(page)
    await checkFits(page)
    const stop = page.getByRole('button', { name: 'Stop' })
    await expect(stop).toBeVisible()
    await expect(page.getByRole('button', { name: 'Say again' })).toHaveCount(0)
    await stop.click()
    await expect(page.locator('[data-speaking-bars]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Say again' })).toBeVisible()
  })

  test('loading: the ribbon shows while smart replies are fetched, and the offline replies stay usable', async ({ page }) => {
    await page.route('**/api/suggest', async (route) => {
      await new Promise((r) => setTimeout(r, 2500))
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ replies: ['One.', 'Two.', 'Three.', 'Four.'] }) })
    })
    await startBoardByMouse(page)
    await partnerSaysByTyping(page, 'Are you in pain?')
    await expect(page.locator('[data-chip="thinking"]')).toBeVisible()
    await expect(page.locator('[data-ribbon]')).toBeAttached()
    await checkFits(page)
    await expect(page.locator('[data-tile-id^="reply-"]')).toHaveCount(4)
    await expect(page.locator('[data-chip="smart"]')).toBeVisible({ timeout: 6000 })
    await expect(page.getByText('One.', { exact: true })).toBeVisible()
  })

  test('offline: the chip says why, and it fits', async ({ page, context }) => {
    await startBoardByMouse(page)
    await context.setOffline(true)
    await partnerSaysByTyping(page, 'Are you in pain?')
    await expect(page.locator('[data-chip="network"]')).toHaveText('Offline replies: no network')
    await checkFits(page)
  })

  test('the switch off chip says the switch is off', async ({ page }) => {
    await startBoardByMouse(page, { cloudSuggestions: false })
    await partnerSaysByTyping(page, 'Are you in pain?')
    await expect(page.locator('[data-chip="off"]')).toHaveText('Offline replies: switch is off')
    await checkFits(page)
  })

  test('history shows the conversation and fits', async ({ page }) => {
    await startBoardByMouse(page, { cloudSuggestions: false })
    await partnerSaysByTyping(page, 'How are you today?')
    await page.locator('[data-tile-id="reply-0"]').click()
    await rest(page)
    await expect(page.getByRole('list', { name: 'Recent conversation' }).getByRole('listitem')).toHaveCount(2)
    await checkFits(page)
  })
})
