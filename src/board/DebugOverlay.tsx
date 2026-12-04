import { useDebugSnapshot } from '@/input/useDebug.ts'

/**
 * A small readout for tuning (R9, R23). It renders only while the debug setting is on, and takes
 * every number from the snapshot that src/input exports, never from raw sensor data.
 * It is not a target and lets pointer events through.
 */
export function DebugOverlay({ visible }: { visible: boolean }) {
  const snap = useDebugSnapshot(visible)
  if (!visible || !snap) return null
  const rows: [string, string][] = [
    ['source', snap.source],
    ['delegate', snap.delegate],
    ['fps', snap.fpsLow ? `${snap.fps} LOW` : String(snap.fps)],
    ['mode', snap.mode],
    ['yaw', snap.yaw],
    ['pitch', snap.pitch],
    ['blink L', snap.blinkLeft],
    ['blink R', snap.blinkRight],
    ['face', snap.face],
    ['hover', snap.hoveredTileId],
    ['calibrated', snap.calibrated],
  ]
  return (
    <div
      data-debug
      className="t-mono pointer-events-none fixed bottom-4 left-4 z-40 rounded-xl border border-brass-500 bg-wood-950 p-3 text-parchment"
    >
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-6">
          <span className="text-brass-400">{name}</span>
          <span data-debug-row={name} className={name === 'fps' && snap.fpsLow ? 'font-bold text-danger' : ''}>
            {value}
          </span>
        </div>
      ))}
    </div>
  )
}
