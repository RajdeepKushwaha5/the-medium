import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InputEngine, OVERLAY_LOCK_RELEASE_MS } from './inputEngine.ts'
/** Drives the mouse frame loop by hand, with two tiles side by side and an optional modal dialog. */
interface Rig {
  engine: InputEngine
  selected: string[]
  /** Move the pointer: 'a', 'b' or 'none' (empty wood). */
  point: (where: 'a' | 'b' | 'none') => void
  /** Advance the clock and run one frame. */
  frame: (ms: number) => void
  openDialog: () => void
  closeDialog: () => void
}
const DWELL_MS = 500
function rig(): Rig {
  const engine = new InputEngine()
  engine.configure({ mode: 'dwell', dwellMs: DWELL_MS, scanMs: 1500, emergencyTrigger: 'lookUp', chime: false })
  const tiles = { a: document.createElement('button'), b: document.createElement('button') }
  tiles.a.dataset.tileId = 'a'
  tiles.b.dataset.tileId = 'b'
  document.body.append(tiles.a, tiles.b)
  let under: HTMLElement | null = null
  // An open dialog covers the tiles, so the pointer is over the dialog and not over a tile.
  document.elementFromPoint = vi.fn(() => document.querySelector<HTMLElement>('[aria-modal="true"]') ?? under)
  const internals = engine as unknown as { mouseX: number; mouseY: number; onMouseFrame: (ts: number) => void; snapshot: { source: string } }
  internals.snapshot = { ...internals.snapshot, source: 'mouse' }
  const selected: string[] = []
  engine.onSelect((id) => selected.push(id))
  let now = 1000
  let dialog: HTMLElement | null = null
  return {
    engine,
    selected,
    point: (where) => {
      under = where === 'none' ? null : tiles[where]
      internals.mouseX = where === 'a' ? 100 : where === 'b' ? 600 : 400
      internals.mouseY = 100
    },
    frame: (ms) => {
      now += ms
      internals.onMouseFrame(now)
    },
    openDialog: () => {
      dialog = document.createElement('div')
      dialog.setAttribute('role', 'dialog')
      dialog.setAttribute('aria-modal', 'true')
      document.body.append(dialog)
    },
    closeDialog: () => {
      dialog?.remove()
      dialog = null
    },
  }
}
/** Run frames for a total time in 50 ms steps. */
function hold(r: Rig, totalMs: number): void {
  for (let t = 0; t < totalMs; t += 50) r.frame(50)
}
beforeEach(() => {
  document.body.innerHTML = ''
})
afterEach(() => {
  document.body.innerHTML = ''
})
describe('selection after a dialog closes (R6.6)', () => {
  it('selects a tile by dwell when no dialog has been open (baseline)', () => {
    const r = rig()
    r.point('a')
    hold(r, DWELL_MS + 100)
    expect(r.selected).toEqual(['a'])
  })
  it('does not select the tile under the pointer again after a dialog closes, however long it rests there', () => {
    const r = rig()
    r.point('a')
    hold(r, DWELL_MS + 100)
    expect(r.selected).toEqual(['a'])
    r.openDialog()
    hold(r, 200)
    r.closeDialog()
    hold(r, DWELL_MS * 6)
    expect(r.selected).toEqual(['a'])
  })
  it('selects it again once the pointer has left the tile and come back', () => {
    const r = rig()
    r.point('a')
    r.openDialog()
    hold(r, 200)
    r.closeDialog()
    hold(r, DWELL_MS * 3)
    expect(r.selected).toEqual([])
    r.point('none')
    hold(r, 100)
    r.point('a')
    hold(r, DWELL_MS + 100)
    expect(r.selected).toEqual(['a'])
  })
  it('lets other tiles select straight away', () => {
    const r = rig()
    r.point('a')
    r.openDialog()
    hold(r, 100)
    r.closeDialog()
    hold(r, 100)
    r.point('b')
    hold(r, DWELL_MS + 100)
    expect(r.selected).toEqual(['b'])
  })
  it('holds the tile for 1.5 s after the pointer leaves, then releases it', () => {
    const r = rig()
    r.point('a')
    r.openDialog()
    hold(r, 100)
    r.closeDialog()
    hold(r, 100)
    r.point('none')
    hold(r, OVERLAY_LOCK_RELEASE_MS + 100)
    const lock = (r.engine as unknown as { overlayLock: string | null }).overlayLock
    expect(lock).toBeNull()
    r.point('a')
    hold(r, DWELL_MS + 100)
    expect(r.selected).toEqual(['a'])
  })
  it('does not lock anything when the pointer was on no tile as the dialog closed', () => {
    const r = rig()
    r.point('none')
    r.openDialog()
    hold(r, 100)
    r.closeDialog()
    hold(r, 100)
    r.point('a')
    hold(r, DWELL_MS + 100)
    expect(r.selected).toEqual(['a'])
  })
  it('works for every dialog or overlay with aria-modal, such as the emergency alert', () => {
    const r = rig()
    r.point('b')
    r.openDialog()
    hold(r, 100)
    r.closeDialog()
    hold(r, DWELL_MS * 4)
    expect(r.selected).toEqual([])
  })
  it('still lets a click select the tile after a dialog closes', () => {
    const r = rig()
    r.point('a')
    r.openDialog()
    hold(r, 100)
    r.closeDialog()
    hold(r, 100)
    r.engine.select('a', 'click')
    expect(r.selected).toEqual(['a'])
  })
})
