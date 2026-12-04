import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import { Icon, type IconName } from './icons.tsx'

/** Board-ui design.md section 4.1: plaque (dark wood), brass plate, lit brass, danger. */
export type TileTone = 'plaque' | 'brass' | 'lit' | 'danger'

/** How long a chosen tile stays lit (R3.2, design.md section 4.2). */
export const CHOSEN_MS = 600

interface TileProps {
  id: string
  onSelect: () => void
  children: ReactNode
  tone?: TileTone
  className?: string
  /** Layout only, such as a grid position. */
  style?: CSSProperties
  /** Accessible name when the visible content is not enough. */
  label?: string
  lang?: string
  /** The current page: lit face, check badge, aria-current="page". */
  current?: boolean
  /** Not selectable now. Stays focusable and named, ignores clicks and the head pointer. */
  disabled?: boolean
  /** A switch tile (Mic, Smart replies): its state, for assistive technology. */
  pressed?: boolean
  /** Caregiver tile: mouse, keyboard and touch only. Head gestures never target it (R12.2). */
  pointerOnly?: boolean
  /** A decorative line icon above the text. */
  icon?: IconName
  iconSize?: number
  /** A small badge pinned to the bottom right corner (for example a source chip). Not part of the centred content. */
  corner?: ReactNode
}

/**
 * A selectable tile. Head pointer, dwell, blink, glance, switch scanning, mouse, keyboard and
 * touch all end in the same engine.select() call, so every way of choosing gives the same
 * feedback (accessibility.md parity). The tile is always at least 120 px on each side.
 */
export function Tile({
  id,
  onSelect,
  children,
  tone = 'plaque',
  className = '',
  style,
  label,
  lang,
  current = false,
  pressed,
  disabled = false,
  pointerOnly = false,
  icon,
  iconSize = 40,
  corner,
}: TileProps) {
  const snap = useEngineSnapshot()
  const [flashes, setFlashes] = useState(0)
  const [chosen, setChosen] = useState(false)
  const onSelectRef = useRef(onSelect)
  const chosenTimer = useRef<number | null>(null)
  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])
  useEffect(
    () =>
      engine.onSelect((tileId) => {
        if (tileId !== id || disabled) return
        setFlashes((n) => n + 1)
        setChosen(true)
        if (chosenTimer.current !== null) window.clearTimeout(chosenTimer.current)
        chosenTimer.current = window.setTimeout(() => setChosen(false), CHOSEN_MS)
        onSelectRef.current()
      }),
    [id, disabled],
  )
  useEffect(
    () => () => {
      if (chosenTimer.current !== null) window.clearTimeout(chosenTimer.current)
    },
    [],
  )
  // A disabled or pointer-only tile carries no data-tile-id, so the head pointer cannot hit it.
  const headTarget = !pointerOnly && !disabled
  const hovered = headTarget && snap.hoveredTileId === id
  const scanned = headTarget && snap.scanTileId === id
  return (
    <button
      type="button"
      data-tile-id={headTarget ? id : undefined}
      data-tile-key={id}
      aria-label={label}
      aria-current={current ? 'page' : undefined}
      aria-pressed={pressed}
      aria-disabled={disabled || undefined}
      lang={lang}
      style={style}
      onClick={() => {
        if (!disabled) engine.select(id, 'click')
      }}
      className={[
        'tile tile-motion min-h-[120px] min-w-[120px]',
        tone,
        hovered ? 'is-hovered' : '',
        scanned ? 'is-scanned' : '',
        chosen ? 'is-chosen' : '',
        current ? 'is-current' : '',
        disabled ? 'is-disabled' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span aria-hidden className="tile-pool tile-motion" />
      <span aria-hidden className="tile-dwell" />
      {flashes > 0 && <span key={flashes} aria-hidden className="tile-flash flash" />}
      {current && (
        <span aria-hidden className="tile-badge">
          <Icon name="check" size={18} />
        </span>
      )}
      <span className="tile-content">
        {icon && <Icon name={icon} size={iconSize} />}
        {children}
      </span>
      {corner}
    </button>
  )
}
