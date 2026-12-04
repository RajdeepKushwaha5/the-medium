/**
 * The planchette's drawing (board-ui design.md section 6), factored out of PlanchetteCursor so the
 * landing page's talking dial can show the same look (same lens, same progress ring) without
 * depending on the live input engine. Pure and stateless: every number comes in as a prop.
 *
 * `idPrefix` keeps the gradient ids unique when more than one glyph is on the page at once (the
 * live cursor and the landing dial's planchette, for example).
 */

export const GLYPH_WIDTH = 92
export const GLYPH_HEIGHT = 108
export const GLYPH_HOT_X = 46
export const GLYPH_HOT_Y = 56
export const GLYPH_RING_RADIUS = 30
export const GLYPH_RING_STROKE = 6
export const GLYPH_RING_UNDERLAY_STROKE = 10

const circumference = (radius: number): number => 2 * Math.PI * radius
export const GLYPH_RING_LENGTH = circumference(GLYPH_RING_RADIUS)

/** `stroke-dashoffset` that draws `progress` (0 to 1) of a ring, clockwise from 12 o'clock. */
export function glyphRingOffset(progress: number, ringLength: number = GLYPH_RING_LENGTH): number {
  const clamped = Math.min(1, Math.max(0, progress))
  return ringLength * (1 - clamped)
}

export interface PlanchetteGlyphProps {
  idPrefix: string
  /** 0 to 1. The ring is hidden entirely at 0, shown from the first frame above it. */
  ringProgress?: number
  /** Shows the two "frozen" pause bars in the lens instead of the centre dot. */
  paused?: boolean
}

/** The heart shaped body, glass lens and selection ring, with no position or size of its own. */
export function PlanchetteGlyph({ idPrefix, ringProgress = 0, paused = false }: PlanchetteGlyphProps): React.JSX.Element {
  const glassId = `${idPrefix}-glass`
  return (
    <svg
      width={GLYPH_WIDTH}
      height={GLYPH_HEIGHT}
      viewBox={`0 0 ${GLYPH_WIDTH} ${GLYPH_HEIGHT}`}
      className="overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${idPrefix}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b4524" />
          <stop offset="1" stopColor="#3a2312" />
        </linearGradient>
        <radialGradient id={glassId} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff6dc" stopOpacity="0.14" />
          <stop offset="0.6" stopColor="#ffd27a" stopOpacity="0.04" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${idPrefix}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd27a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={GLYPH_HOT_X} cy={GLYPH_HOT_Y} r="52" fill={`url(#${idPrefix}-halo)`} className="candle-glow" />
      {/* Heart shaped body, pointing up, with three brass feet. */}
      <path
        d="M46 4 C 58 22, 86 40, 86 66 C 86 92, 64 104, 46 92 C 28 104, 6 92, 6 66 C 6 40, 34 22, 46 4 Z"
        fill={`url(#${idPrefix}-wood)`}
        stroke="#e2b85c"
        strokeWidth="2.5"
      />
      <path d="M46 12 C 56 27, 79 43, 79 66" fill="none" stroke="#fbe7b4" strokeOpacity="0.25" strokeWidth="1.5" />
      <circle cx="46" cy="96" r="3" fill="#c9963b" />
      <circle cx="16" cy="80" r="3" fill="#c9963b" />
      <circle cx="76" cy="80" r="3" fill="#c9963b" />
      {/* Glass window: a clear lens. No fill behind it, so whatever is under the hotspot stays readable. */}
      <circle cx={GLYPH_HOT_X} cy={GLYPH_HOT_Y} r="18.6" fill="none" stroke="#0a0502" strokeOpacity="0.7" strokeWidth="1.2" />
      <circle cx={GLYPH_HOT_X} cy={GLYPH_HOT_Y} r="17" fill="none" stroke="#e2b85c" strokeWidth="2.6" />
      <circle cx={GLYPH_HOT_X} cy={GLYPH_HOT_Y} r="15.6" fill={`url(#${glassId})`} />
      {/* A soft highlight on the upper left of the glass. */}
      <path
        d={`M${GLYPH_HOT_X - 11} ${GLYPH_HOT_Y - 4} A 12 12 0 0 1 ${GLYPH_HOT_X - 3} ${GLYPH_HOT_Y - 11}`}
        fill="none"
        stroke="#fff6dc"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {paused ? (
        <g data-pause>
          <rect x={GLYPH_HOT_X - 6} y={GLYPH_HOT_Y - 7} width="4" height="14" rx="1" fill="#fbe7b4" />
          <rect x={GLYPH_HOT_X + 2} y={GLYPH_HOT_Y - 7} width="4" height="14" rx="1" fill="#fbe7b4" />
        </g>
      ) : (
        <circle cx={GLYPH_HOT_X} cy={GLYPH_HOT_Y} r="1.6" fill="#ffd27a" stroke="#0a0502" strokeWidth="0.8" />
      )}
      {/* Selection progress: a wood-950 underlay so the glow reads on brass and on wood. Hidden at 0. */}
      <g
        data-ring
        visibility={ringProgress > 0 ? 'visible' : 'hidden'}
        transform={`rotate(-90 ${GLYPH_HOT_X} ${GLYPH_HOT_Y})`}
      >
        <circle cx={GLYPH_HOT_X} cy={GLYPH_HOT_Y} r={GLYPH_RING_RADIUS} fill="none" stroke="#0a0502" strokeWidth={GLYPH_RING_UNDERLAY_STROKE} />
        <circle
          data-ring-arc
          cx={GLYPH_HOT_X}
          cy={GLYPH_HOT_Y}
          r={GLYPH_RING_RADIUS}
          fill="none"
          stroke="#ffd27a"
          strokeWidth={GLYPH_RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={GLYPH_RING_LENGTH}
          strokeDashoffset={glyphRingOffset(ringProgress)}
        />
      </g>
    </svg>
  )
}
