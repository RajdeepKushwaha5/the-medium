/**
 * The progress ring around the calibration dot (R7.2, R7.3, design.md section 5.10): a 12 px wood-950
 * underlay and an 8 px glow arc on a radius of 64, filling clockwise from 12 o'clock as the hold
 * goes from 0 to 1. The arc is data, so it keeps working under reduced motion.
 */
export const DOT_RING_RADIUS = 64
export const DOT_RING_STROKE = 8
export const DOT_RING_UNDERLAY_STROKE = 12
export const DOT_RING_SIZE = 160
export const DOT_RING_LENGTH = 2 * Math.PI * DOT_RING_RADIUS
/** `stroke-dashoffset` for a hold progress from 0 to 1: circumference times (1 - progress). */
export function dotRingOffset(progress: number): number {
  return DOT_RING_LENGTH * (1 - Math.min(1, Math.max(0, progress)))
}
export function DotRing({ progress }: { progress: number }): React.JSX.Element {
  const c = DOT_RING_SIZE / 2
  return (
    <svg aria-hidden width={DOT_RING_SIZE} height={DOT_RING_SIZE} viewBox={`0 0 ${DOT_RING_SIZE} ${DOT_RING_SIZE}`} className="absolute inset-0" data-dot-ring>
      <g transform={`rotate(-90 ${c} ${c})`}>
        <circle cx={c} cy={c} r={DOT_RING_RADIUS} fill="none" stroke="#0a0502" strokeWidth={DOT_RING_UNDERLAY_STROKE} />
        <circle
          data-dot-ring-arc
          cx={c}
          cy={c}
          r={DOT_RING_RADIUS}
          fill="none"
          stroke="#ffd27a"
          strokeWidth={DOT_RING_STROKE}
          strokeLinecap="butt"
          strokeDasharray={DOT_RING_LENGTH}
          strokeDashoffset={dotRingOffset(progress)}
        />
      </g>
    </svg>
  )
}
