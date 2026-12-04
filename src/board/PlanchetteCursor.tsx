import { useEffect, useRef } from 'react'
import { useDensityValue } from '@/app/density.ts'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'

/**
 * The planchette (board-ui design.md section 6): a carved, heart shaped pointer with a glass
 * window. The window is the hotspot, so it sits over whatever is being chosen. It is moved every
 * frame by writing a transform, never through React state.
 *
 * The drawing is on a 92 x 108 grid and scaled by 1.3 on large screens (120 x 140 px), which
 * scales the rings with it.
 */
export const CURSOR_WIDTH = 92
export const CURSOR_HEIGHT = 108
/** The glass window is the hotspot. */
export const HOT_X = 46
export const HOT_Y = 56
/** The cursor is this much bigger on large screens (design.md section 6). */
export const LARGE_SCALE = 1.3
/** Selection progress ring: radius, glow stroke, and the wood-950 underlay stroke beneath it. */
export const RING_RADIUS = 30
export const RING_STROKE = 6
export const RING_UNDERLAY_STROKE = 10
/** Emergency ring: radius, danger stroke, underlay stroke. */
export const ALARM_RADIUS = 40
export const ALARM_STROKE = 6
export const ALARM_UNDERLAY_STROKE = 10
/** The cursor fades to this while the face is lost, so it clearly looks paused. */
export const FROZEN_OPACITY = 0.45

const circumference = (radius: number): number => 2 * Math.PI * radius
const RING = circumference(RING_RADIUS)
const ALARM_RING = circumference(ALARM_RADIUS)

/** `stroke-dashoffset` that draws `progress` (0 to 1) of a ring, clockwise from 12 o'clock. */
export function ringOffset(progress: number, ringLength: number = RING): number {
  const clamped = Math.min(1, Math.max(0, progress))
  return ringLength * (1 - clamped)
}

/**
 * The glowing cursor with its progress ring. A ring around the window fills while a selection is
 * building, and shows from the first frame of progress. A red ring shows the emergency gesture
 * building. Both are data, so they keep working under reduced motion.
 */
export function PlanchetteCursor() {
  const snap = useEngineSnapshot()
  const density = useDensityValue()
  const scale = density === 'large' ? LARGE_SCALE : 1
  const rootRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<SVGGElement>(null)
  const ringArcRef = useRef<SVGCircleElement>(null)
  const alarmRef = useRef<SVGGElement>(null)
  const alarmArcRef = useRef<SVGCircleElement>(null)
  const pauseRef = useRef<SVGGElement>(null)

  useEffect(
    () =>
      engine.onFrame((f) => {
        const root = rootRef.current
        if (!root) return
        root.style.transform = `translate3d(${f.px - HOT_X * scale}px, ${f.py - HOT_Y * scale}px, 0)`
        root.style.opacity = f.frozen ? String(FROZEN_OPACITY) : '1'
        ringArcRef.current?.setAttribute('stroke-dashoffset', String(ringOffset(f.progress)))
        ringRef.current?.setAttribute('visibility', f.progress > 0 ? 'visible' : 'hidden')
        alarmArcRef.current?.setAttribute('stroke-dashoffset', String(ringOffset(f.emergencyProgress, ALARM_RING)))
        alarmRef.current?.setAttribute('visibility', f.emergencyProgress > 0 ? 'visible' : 'hidden')
        pauseRef.current?.setAttribute('visibility', f.frozen ? 'visible' : 'hidden')
      }),
    [scale],
  )

  // Switch scanning moves a highlight, not a pointer.
  if (snap.source === null || snap.mode === 'switch') return null
  const width = CURSOR_WIDTH * scale
  const height = CURSOR_HEIGHT * scale
  return (
    <div
      ref={rootRef}
      data-cursor
      aria-hidden
      className="cursor-fade pointer-events-none fixed left-0 top-0 z-50 will-change-transform"
      style={{ width, height }}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${CURSOR_WIDTH} ${CURSOR_HEIGHT}`}
        className="overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
      >
        <defs>
          <linearGradient id="pl-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6b4524" />
            <stop offset="1" stopColor="#3a2312" />
          </linearGradient>
          <radialGradient id="pl-glass" cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#fff6dc" stopOpacity="0.14" />
            <stop offset="0.6" stopColor="#ffd27a" stopOpacity="0.04" />
            <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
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
        {/* Glass window: a clear lens. No fill behind it, so the letter or word under the hotspot stays readable. */}
        <circle cx={HOT_X} cy={HOT_Y} r="18.6" fill="none" stroke="#0a0502" strokeOpacity="0.7" strokeWidth="1.2" />
        <circle cx={HOT_X} cy={HOT_Y} r="17" fill="none" stroke="#e2b85c" strokeWidth="2.6" />
        <circle cx={HOT_X} cy={HOT_Y} r="15.6" fill="url(#pl-glass)" />
        {/* A soft highlight on the upper left of the glass. */}
        <path
          d={`M${HOT_X - 11} ${HOT_Y - 4} A 12 12 0 0 1 ${HOT_X - 3} ${HOT_Y - 11}`}
          fill="none"
          stroke="#fff6dc"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx={HOT_X} cy={HOT_Y} r="1.6" fill="#ffd27a" stroke="#0a0502" strokeWidth="0.8" />        {/* Face lost: two pause bars in the window */}
        <g ref={pauseRef} data-pause visibility="hidden">
          <rect x={HOT_X - 6} y={HOT_Y - 7} width="4" height="14" rx="1" fill="#fbe7b4" />
          <rect x={HOT_X + 2} y={HOT_Y - 7} width="4" height="14" rx="1" fill="#fbe7b4" />
        </g>
        {/* Selection progress: a wood-950 underlay so the glow reads on brass and on wood. */}
        <g ref={ringRef} data-ring visibility="hidden" transform={`rotate(-90 ${HOT_X} ${HOT_Y})`}>
          <circle cx={HOT_X} cy={HOT_Y} r={RING_RADIUS} fill="none" stroke="#0a0502" strokeWidth={RING_UNDERLAY_STROKE} />
          <circle
            ref={ringArcRef}
            data-ring-arc
            cx={HOT_X}
            cy={HOT_Y}
            r={RING_RADIUS}
            fill="none"
            stroke="#ffd27a"
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={RING}
          />
        </g>
        {/* Emergency progress */}
        <g ref={alarmRef} data-alarm-ring visibility="hidden" transform={`rotate(-90 ${HOT_X} ${HOT_Y})`}>
          <circle cx={HOT_X} cy={HOT_Y} r={ALARM_RADIUS} fill="none" stroke="#0a0502" strokeWidth={ALARM_UNDERLAY_STROKE} />
          <circle
            ref={alarmArcRef}
            data-alarm-arc
            cx={HOT_X}
            cy={HOT_Y}
            r={ALARM_RADIUS}
            fill="none"
            stroke="#ff5f52"
            strokeWidth={ALARM_STROKE}
            strokeLinecap="round"
            strokeDasharray={ALARM_RING}
            strokeDashoffset={ALARM_RING}
          />
        </g>
      </svg>
    </div>
  )
}
