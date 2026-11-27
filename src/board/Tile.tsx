import { useEffect, useRef, useState, type ReactNode } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'

export type TileTone = 'plain' | 'brass' | 'danger' | 'quiet'

interface TileProps {
  id: string
  onSelect: () => void
  children: ReactNode
  tone?: TileTone
  className?: string
  /** Accessible name when the visible content is not enough. */
  label?: string
  lang?: string
}

const TONES: Record<TileTone, string> = {
  plain: 'plaque text-parchment',
  brass: 'plaque text-brass-200 border-brass-400/70',
  danger: 'text-white border-2 border-danger/80 bg-[#5a160e] shadow-[inset_0_1px_0_rgb(255_200_190/0.15)]',
  quiet: 'plaque text-brass-300/90',
}

/**
 * A selectable tile. Head pointer, dwell, blink, glance, switch scanning,
 * mouse, keyboard and touch all end in the same engine.select() call, so
 * every way of choosing gives the same feedback (accessibility.md parity).
 */
export function Tile({ id, onSelect, children, tone = 'plain', className = '', label, lang }: TileProps) {
  const snap = useEngineSnapshot()
  const [flashes, setFlashes] = useState(0)
  const onSelectRef = useRef(onSelect)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(
    () =>
      engine.onSelect((tileId) => {
        if (tileId !== id) return
        setFlashes((n) => n + 1)
        onSelectRef.current()
      }),
    [id],
  )

  const hovered = snap.hoveredTileId === id
  const scanned = snap.scanTileId === id

  return (
    <button
      type="button"
      data-tile-id={id}
      aria-label={label}
      lang={lang}
      onClick={() => engine.select(id, 'click')}
      className={[
        'group relative isolate flex min-h-[120px] min-w-[120px] items-center justify-center overflow-hidden rounded-2xl px-5 py-4 text-center',
        'transition-[transform,box-shadow,border-color] duration-200 ease-out outline-none',
        TONES[tone],
        hovered ? 'scale-[1.02] border-glow! shadow-[0_0_0_2px_var(--color-glow),0_0_42px_-6px_rgb(255_200_110/0.7)]' : '',
        scanned ? 'shadow-[0_0_0_4px_var(--color-glow),0_0_48px_-4px_rgb(255_200_110/0.85)]' : '',
        className,
      ].join(' ')}
    >
      {/* Candlelight pooling under the planchette while it rests here. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_60%,rgb(255_200_110/0.22),transparent_65%)] transition-opacity duration-300 ${hovered || scanned ? 'opacity-100' : 'opacity-0'}`}
      />
      {/* Dwell progress, written by the engine as --dwell (0..1) without re-rendering. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 origin-left bg-gradient-to-r from-brass-500 via-glow to-brass-200"
        style={{ transform: 'scaleX(var(--dwell, 0))' }}
      />
      {flashes > 0 && <span key={flashes} aria-hidden className="flash pointer-events-none absolute inset-0 rounded-2xl" />}
      <span className="relative">{children}</span>
    </button>
  )
}
