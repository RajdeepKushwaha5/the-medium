import { useEffect, useState } from 'react'
import { buildDebugSnapshot, createLowFpsTracker, DEBUG_UPDATE_MS, type DebugSnapshot } from './debugSnapshot.ts'
import { engine } from './inputEngine.ts'

/**
 * The debug overlay's numbers (board-ui R23). While `enabled` is false this subscribes to
 * nothing, formats nothing and returns null. While true it updates five times a second at most.
 * It reads the engine state inside the frame callback rather than subscribing to the engine store.
 */
export function useDebugSnapshot(enabled: boolean): DebugSnapshot | null {
  const [snapshot, setSnapshot] = useState<DebugSnapshot | null>(null)

  useEffect(() => {
    if (!enabled) {
      setSnapshot(null)
      return
    }
    const tracker = createLowFpsTracker()
    let last = -Infinity
    setSnapshot(buildDebugSnapshot(engine.getSnapshot(), null, false))
    const stop = engine.onFrame((frame) => {
      const now = performance.now()
      if (now - last < DEBUG_UPDATE_MS) return
      last = now
      setSnapshot(buildDebugSnapshot(engine.getSnapshot(), frame, tracker.update(frame.fps, now)))
    })
    return () => {
      stop()
      tracker.reset()
    }
  }, [enabled])

  return enabled ? snapshot : null
}
