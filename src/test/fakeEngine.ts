import { useSyncExternalStore } from 'react'
import { vi } from 'vitest'

/**
 * A stand in for the input engine in component tests. Tiles listen to `onSelect` and read the
 * engine snapshot, so the fake keeps both and lets a test choose a tile or change the snapshot.
 * Use it with:
 *
 *   vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
 *   vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)
 */
export interface FakeSnapshot {
  source: 'camera' | 'mouse' | null
  status: 'idle' | 'loading' | 'running' | 'error'
  error: string | null
  delegate: 'GPU' | 'CPU' | null
  mode: 'dwell' | 'longBlink' | 'glance' | 'switch'
  hoveredTileId: string | null
  scanTileId: string | null
  faceWarning: boolean
  emergency: boolean
  calibrated: boolean
}

const DEFAULT: FakeSnapshot = {
  source: 'mouse',
  status: 'running',
  error: null,
  delegate: null,
  mode: 'dwell',
  hoveredTileId: null,
  scanTileId: null,
  faceWarning: false,
  emergency: false,
  calibrated: false,
}

type SelectListener = (tileId: string, via: string) => void
type FrameListener = (frame: { px: number; py: number; progress: number; emergencyProgress: number; frozen: boolean; raw: null; fps: number }) => void

const state = {
  snapshot: { ...DEFAULT } as FakeSnapshot,
  selectListeners: new Set<SelectListener>(),
  frameListeners: new Set<FrameListener>(),
  subscribers: new Set<() => void>(),
}

export const fakeEngine = {
  subscribe: (fn: () => void): (() => void) => {
    state.subscribers.add(fn)
    return () => state.subscribers.delete(fn)
  },
  getSnapshot: (): FakeSnapshot => state.snapshot,
  onSelect: (fn: SelectListener): (() => void) => {
    state.selectListeners.add(fn)
    return () => state.selectListeners.delete(fn)
  },
  onFrame: (fn: FrameListener): (() => void) => {
    state.frameListeners.add(fn)
    return () => state.frameListeners.delete(fn)
  },
  /** Like the real engine: every way of choosing a tile ends here. */
  select: vi.fn((tileId: string, via: string): void => {
    for (const fn of [...state.selectListeners]) fn(tileId, via)
  }),
  restartScan: vi.fn(),
  triggerEmergency: vi.fn(),
  clearEmergency: vi.fn(),
  configure: vi.fn(),
  // Used by the app screens (App.flow.test).
  setEmergencyArmed: vi.fn(),
  setCalibration: vi.fn(),
  startCamera: vi.fn(() => Promise.resolve()),
  startMouse: vi.fn(),
  stop: vi.fn(),
}

export const engineModule = { engine: fakeEngine }

export function useFakeEngineSnapshot(): FakeSnapshot {
  return useSyncExternalStore(fakeEngine.subscribe, fakeEngine.getSnapshot)
}
export const useEngineModule = { useEngineSnapshot: useFakeEngineSnapshot }

/** Changes the snapshot and tells every component that reads it. */
export function setEngineSnapshot(patch: Partial<FakeSnapshot>): void {
  state.snapshot = { ...state.snapshot, ...patch }
  for (const fn of [...state.subscribers]) fn()
}

/** Sends a frame to everything listening, like the engine does every animation frame. */
export function emitFrame(frame: Partial<Parameters<FrameListener>[0]> = {}): void {
  const full = { px: 0, py: 0, progress: 0, emergencyProgress: 0, frozen: false, raw: null, fps: 30, ...frame }
  for (const fn of [...state.frameListeners]) fn(full)
}

export function resetFakeEngine(): void {
  state.snapshot = { ...DEFAULT }
  state.selectListeners.clear()
  state.frameListeners.clear()
  state.subscribers.clear()
  fakeEngine.select.mockClear()
  fakeEngine.restartScan.mockClear()
  fakeEngine.triggerEmergency.mockClear()
  fakeEngine.clearEmergency.mockClear()
  for (const fn of [fakeEngine.setEmergencyArmed, fakeEngine.setCalibration, fakeEngine.startCamera, fakeEngine.startMouse, fakeEngine.stop, fakeEngine.configure]) fn.mockClear()
}
