import { useEffect, useRef } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'

const WIDTH = 92
const HEIGHT = 108
/** The glass window is the hotspot: it sits over whatever is being chosen. */
const HOT_X = 46
const HOT_Y = 56
const RING_R = 26
const RING = 2 * Math.PI * RING_R
const ALARM_R = 42
const ALARM_RING = 2 * Math.PI * ALARM_R

/**
 * The planchette: a carved heart shaped pointer with a glass window, moved
 * every frame by writing a transform (never through React state). A ring
 * around the window fills while a selection is building; a red ring shows
 * the emergency gesture building.
 */
export function PlanchetteCursor() {
  const snap = useEngineSnapshot()
  const rootRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<SVGCircleElement>(null)
  const alarmRef = useRef<SVGCircleElement>(null)

  useEffect(
    () =>
      engine.onFrame((f) => {
        const root = rootRef.current
        if (!root) return
        root.style.transform = `translate3d(${f.px - HOT_X}px, ${f.py - HOT_Y}px, 0)`
        root.style.opacity = f.frozen ? '0.45' : '1'
        ringRef.current?.setAttribute('stroke-dashoffset', String(RING * (1 - f.progress)))
        alarmRef.current?.setAttribute('stroke-dashoffset', String(ALARM_RING * (1 - f.emergencyProgress)))
      }),
    [],
  )

  // Switch scanning moves a highlight, not a pointer.
  if (snap.source === null || snap.mode === 'switch') return null

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-50 will-change-transform"
      style={{ width: WIDTH, height: HEIGHT, transition: 'opacity 200ms' }}
    >
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]">
        <defs>
          <linearGradient id="pl-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6b4524" />
            <stop offset="1" stopColor="#3a2312" />
          </linearGradient>
          <radialGradient id="pl-glass" cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#fff6dc" stopOpacity="0.55" />
            <stop offset="0.6" stopColor="#ffd27a" stopOpacity="0.18" />
            <stop offset="1" stopColor="#ffd27a" stopOpacity="0.05" />
          </radialGradient>
          <radialGradient id="pl-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd27a" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={HOT_X} cy={HOT_Y} r="52" fill="url(#pl-halo)" className="candle-glow" />
        {/* Heart shaped body, pointing up, with three brass feet. */}
        <path
          d="M46 4 C 58 22, 86 40, 86 66 C 86 92, 64 104, 46 92 C 28 104, 6 92, 6 66 C 6 40, 34 22, 46 4 Z"
          fill="url(#pl-wood)"
          stroke="#e2b85c"
          strokeWidth="2.5"
        />
        <path d="M46 12 C 56 27, 79 43, 79 66" fill="none" stroke="#fbe7b4" strokeOpacity="0.25" strokeWidth="1.5" />
        <circle cx="46" cy="96" r="3" fill="#c9963b" />
        <circle cx="16" cy="80" r="3" fill="#c9963b" />
        <circle cx="76" cy="80" r="3" fill="#c9963b" />
        {/* Glass window */}
        <circle cx={HOT_X} cy={HOT_Y} r="17" fill="#120904" stroke="#c9963b" strokeWidth="3" />
        <circle cx={HOT_X} cy={HOT_Y} r="15" fill="url(#pl-glass)" />
        <circle cx={HOT_X} cy={HOT_Y} r="2.5" fill="#ffd27a" />
        {/* Selection progress */}
        <circle
          ref={ringRef}
          cx={HOT_X}
          cy={HOT_Y}
          r={RING_R}
          fill="none"
          stroke="#ffd27a"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING}
          transform={`rotate(-90 ${HOT_X} ${HOT_Y})`}
        />
        {/* Emergency progress */}
        <circle
          ref={alarmRef}
          cx={HOT_X}
          cy={HOT_Y}
          r={ALARM_R}
          fill="none"
          stroke="#ff5f52"
          strokeWidth="5"
          strokeDasharray={ALARM_RING}
          strokeDashoffset={ALARM_RING}
          transform={`rotate(-90 ${HOT_X} ${HOT_Y})`}
        />
      </svg>
    </div>
  )
}
