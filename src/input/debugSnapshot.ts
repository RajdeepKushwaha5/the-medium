/**
 * debugSnapshot.ts
 * The numbers the debug overlay shows, already formatted for display (board-ui R23).
 * This is the only code outside the engine that reads `EngineFrame.raw`, so the board never sees
 * raw sensor data: it gets strings and a few flags.
 */
import type { EngineFrame, EngineSnapshot } from './inputEngine.ts'
import type { GestureMode } from './gestures.ts'

/** Frames per second below which the tracker is running too slowly (input-tuning.md). */
export const LOW_FPS_THRESHOLD = 24
/** The fps must stay below the threshold for longer than this before it is called low (R23.3). */
export const LOW_FPS_SUSTAIN_MS = 2000
/** The overlay is read by a person, so five updates a second is plenty (R23.3). */
export const DEBUG_UPDATE_MS = 200

export interface DebugSnapshot {
  source: 'camera' | 'mouse' | 'none'
  delegate: 'GPU' | 'CPU' | '-'
  /** Whole frames per second. */
  fps: number
  /** Below the threshold for more than two seconds. */
  fpsLow: boolean
  mode: GestureMode
  /** Degrees with one decimal, or '-' when there is no face data. */
  yaw: string
  pitch: string
  /** Blink scores with two decimals, or '-'. */
  blinkLeft: string
  blinkRight: string
  face: 'ok' | 'lost' | '-'
  hoveredTileId: string
  calibrated: 'yes' | 'defaults'
}

export interface LowFpsTracker {
  /** Feeds one reading. Returns true once fps has been below the threshold for longer than the sustain time. */
  update(fps: number, nowMs: number): boolean
  reset(): void
}

export function createLowFpsTracker(
  threshold: number = LOW_FPS_THRESHOLD,
  sustainMs: number = LOW_FPS_SUSTAIN_MS,
): LowFpsTracker {
  let belowSince: number | null = null
  return {
    update(fps, nowMs) {
      if (fps >= threshold) {
        belowSince = null
        return false
      }
      if (belowSince === null) belowSince = nowMs
      return nowMs - belowSince > sustainMs
    },
    reset() {
      belowSince = null
    },
  }
}

const NONE = '-'

/**
 * Builds the display ready snapshot. `frame` is null before the first frame arrives.
 * `fpsLow` comes from a LowFpsTracker, because it depends on how long the fps has been low.
 */
export function buildDebugSnapshot(engine: EngineSnapshot, frame: EngineFrame | null, fpsLow: boolean): DebugSnapshot {
  const raw = frame?.raw ?? null
  return {
    source: engine.source ?? 'none',
    delegate: engine.delegate ?? NONE,
    fps: frame?.fps ?? 0,
    fpsLow,
    mode: engine.mode,
    yaw: raw ? raw.yaw.toFixed(1) : NONE,
    pitch: raw ? raw.pitch.toFixed(1) : NONE,
    blinkLeft: raw ? raw.blinkLeft.toFixed(2) : NONE,
    blinkRight: raw ? raw.blinkRight.toFixed(2) : NONE,
    face: raw ? (raw.faceLost ? 'lost' : 'ok') : NONE,
    hoveredTileId: engine.hoveredTileId ?? NONE,
    calibrated: engine.calibrated ? 'yes' : 'defaults',
  }
}
