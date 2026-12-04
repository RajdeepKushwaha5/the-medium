import { describe, expect, it } from 'vitest'
import { findIn, sourceFiles } from './sourceFiles.ts'

/**
 * structure.md: "src/board is UI. It receives cursor position and selection events through the
 * engine, never raw sensor data." Board-ui R23.4: nothing outside src/input reads the raw frame.
 */
const all = sourceFiles()
const outsideInput = all.filter((f) => !f.path.startsWith('src/input/'))

describe('raw sensor data stays inside src/input (R23.4)', () => {
  it('no file outside src/input reads .raw from an engine frame', () => {
    expect(findIn(outsideInput, /\.raw\b/)).toEqual([])
  })

  it('no file outside src/input mentions RawInputFrame', () => {
    expect(findIn(outsideInput, /\bRawInputFrame\b/)).toEqual([])
  })

  it('no file outside src/input calls the engine raw accessors', () => {
    expect(findIn(outsideInput, /\bgetRawFrame\b|\bgetFaceWidthFraction\b/)).toEqual([])
  })

  it('scans a real number of files (the check is not vacuous)', () => {
    expect(outsideInput.length).toBeGreaterThan(20)
    expect(all.some((f) => f.path === 'src/input/debugSnapshot.ts' && /\.raw\b/.test(f.code))).toBe(true)
  })
})

describe('the debug overlay takes its numbers from the snapshot (R23.1)', () => {
  const overlay = all.find((f) => f.path === 'src/board/DebugOverlay.tsx')

  it('imports the hook from src/input and nothing from the engine frame', () => {
    expect(overlay?.code).toContain("from '@/input/useDebug.ts'")
    expect(overlay?.code).not.toMatch(/inputEngine|EngineFrame|onFrame/)
  })

  it('the old Overlays.tsx file is gone (the emergency alert has its own file)', () => {
    const overlays = all.find((f) => f.path === 'src/board/Overlays.tsx')
    expect(overlays).toBeUndefined()
  })

  it('is mounted from App only through the debug setting', () => {
    const app = all.find((f) => f.path === 'src/app/App.tsx')
    expect(app?.code).toMatch(/<DebugOverlay\s+visible=\{settings\.debug\b/)
  })
})
