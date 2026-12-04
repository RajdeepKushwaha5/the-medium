import { describe, expect, it } from 'vitest'
import { buildDebugSnapshot, createLowFpsTracker, LOW_FPS_SUSTAIN_MS, LOW_FPS_THRESHOLD } from './debugSnapshot.ts'
import type { EngineFrame, EngineSnapshot } from './inputEngine.ts'

function engineState(over: Partial<EngineSnapshot> = {}): EngineSnapshot {
  return {
    source: 'camera',
    status: 'running',
    error: null,
    delegate: 'GPU',
    mode: 'dwell',
    hoveredTileId: 'reply-1',
    scanTileId: null,
    faceWarning: false,
    emergency: false,
    calibrated: true,
    ...over,
  }
}

function frame(over: Partial<EngineFrame> = {}): EngineFrame {
  return {
    px: 10,
    py: 20,
    progress: 0,
    emergencyProgress: 0,
    frozen: false,
    fps: 30,
    raw: { yaw: -3.249, pitch: 1.05, blinkLeft: 0.044, blinkRight: 0.1, faceLost: false, timestampMs: 5 },
    ...over,
  }
}

describe('buildDebugSnapshot (R23.1)', () => {
  it('formats the numbers for display', () => {
    expect(buildDebugSnapshot(engineState(), frame(), false)).toEqual({
      source: 'camera',
      delegate: 'GPU',
      fps: 30,
      fpsLow: false,
      mode: 'dwell',
      yaw: '-3.2',
      pitch: '1.1',
      blinkLeft: '0.04',
      blinkRight: '0.10',
      face: 'ok',
      hoveredTileId: 'reply-1',
      calibrated: 'yes',
    })
  })

  it('uses a dash where there is no value before the first frame', () => {
    const snap = buildDebugSnapshot(engineState({ source: null, delegate: null, hoveredTileId: null, calibrated: false }), null, false)
    expect(snap).toMatchObject({
      source: 'none',
      delegate: '-',
      fps: 0,
      yaw: '-',
      pitch: '-',
      blinkLeft: '-',
      blinkRight: '-',
      face: '-',
      hoveredTileId: '-',
      calibrated: 'defaults',
    })
  })

  it('uses a dash for the head and blink values when the frame has no raw data (mouse)', () => {
    const snap = buildDebugSnapshot(engineState({ source: 'mouse', delegate: null }), frame({ raw: null }), false)
    expect(snap.yaw).toBe('-')
    expect(snap.face).toBe('-')
    expect(snap.source).toBe('mouse')
    expect(snap.fps).toBe(30)
  })

  it('shows a lost face', () => {
    const raw = { yaw: 0, pitch: 0, blinkLeft: 0, blinkRight: 0, faceLost: true, timestampMs: 1 }
    expect(buildDebugSnapshot(engineState(), frame({ raw }), false).face).toBe('lost')
  })

  it('passes the low fps flag through and shows the mode', () => {
    const snap = buildDebugSnapshot(engineState({ mode: 'glance' }), frame({ fps: 10 }), true)
    expect(snap.fpsLow).toBe(true)
    expect(snap.mode).toBe('glance')
  })
})

describe('createLowFpsTracker (R23.3)', () => {
  it('uses 24 fps and 2 seconds', () => {
    expect(LOW_FPS_THRESHOLD).toBe(24)
    expect(LOW_FPS_SUSTAIN_MS).toBe(2000)
  })

  it('is false at 23 fps for 1.9 s and true at 2.1 s', () => {
    const t = createLowFpsTracker()
    expect(t.update(23, 0)).toBe(false)
    expect(t.update(23, 1900)).toBe(false)
    expect(t.update(23, 2100)).toBe(true)
  })

  it('needs more than two seconds, not exactly two', () => {
    const t = createLowFpsTracker()
    t.update(20, 0)
    expect(t.update(20, 2000)).toBe(false)
    expect(t.update(20, 2001)).toBe(true)
  })

  it('is false while fps is at or above 24', () => {
    const t = createLowFpsTracker()
    expect(t.update(24, 0)).toBe(false)
    expect(t.update(24, 10_000)).toBe(false)
    expect(t.update(60, 20_000)).toBe(false)
  })

  it('resets the moment fps recovers, and starts counting again from the next dip', () => {
    const t = createLowFpsTracker()
    t.update(10, 0)
    expect(t.update(10, 3000)).toBe(true)
    expect(t.update(30, 3100)).toBe(false)
    expect(t.update(10, 3200)).toBe(false)
    expect(t.update(10, 5100)).toBe(false)
    expect(t.update(10, 5300)).toBe(true)
  })

  it('reset() forgets a dip in progress', () => {
    const t = createLowFpsTracker()
    t.update(10, 0)
    t.reset()
    expect(t.update(10, 3000)).toBe(false)
  })
})
