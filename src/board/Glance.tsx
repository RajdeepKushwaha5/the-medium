import { useEffect, useState } from 'react'
import type { Language } from '@/profile/settingsSchema.ts'
import { PHRASES, QUICK_NEED_IDS, phraseText } from '@/suggest/phrases.ts'
import type { Suggestion } from '@/suggest/ranking.ts'
import { Tile, type TileTone } from './Tile.tsx'

interface GlanceProps {
  suggestions: Suggestion[]
  language: Language
  /** A new question returns to the first page. */
  resetKey: string
  onChoose: (text: string, id: string) => void
  onHelp: () => void
}

interface GlanceItem {
  key: string
  text: string
  act: () => void
  tone: TileTone
}

const POSITIONS = ['tl', 'tr', 'bl'] as const
const PER_PAGE = POSITIONS.length

/**
 * Glance mode (R12.1): four huge targets, with a dashed resting area in the middle. Resting
 * there selects nothing. Three tiles show replies, needs and Call for help, in pages; the fourth
 * is More. The gesture holds on a tile to choose it, so each tile shows the usual hover ring and
 * progress bar, and the cursor shows its ring.
 */
export function Glance({ suggestions, language, resetKey, onChoose, onHelp }: GlanceProps) {
  const [pageIndex, setPageIndex] = useState(0)
  useEffect(() => setPageIndex(0), [resetKey])

  const items: GlanceItem[] = [
    ...suggestions.map((s) => ({ key: s.id, text: s.text, act: () => onChoose(s.text, s.id), tone: 'plaque' as const })),
    ...QUICK_NEED_IDS.map((id) => PHRASES.find((p) => p.id === id))
      .filter((p) => p !== undefined)
      .map((p) => ({ key: p.id, text: phraseText(p, language), act: () => onChoose(phraseText(p, language), p.id), tone: 'plaque' as const })),
    { key: 'help', text: 'Call for help', act: onHelp, tone: 'danger' as const },
  ]
  const pages = Math.ceil(items.length / PER_PAGE)
  const current = pageIndex % pages
  const shown = items.slice(current * PER_PAGE, current * PER_PAGE + PER_PAGE)
  return (
    <main className="board-page board-dim" data-page="glance">
      <div className="glance-grid">
        {POSITIONS.map((position, i) => {
          const item = shown[i]
          return item ? (
            <Tile
              key={`${item.key}-${pageIndex}`}
              id={`glance-${position}`}
              tone={item.tone}
              lang={language}
              className="crossfade"
              onSelect={item.act}
            >
              <span className="t-reply" style={{ fontSize: 'calc(var(--fs-reply) + 4px)' }}>
                {item.text}
              </span>
            </Tile>
          ) : (
            <div key={`gap-${position}`} aria-hidden />
          )
        })}
        <Tile id="glance-br" tone="brass" onSelect={() => setPageIndex((p) => p + 1)}>
          <span className="t-display-md">More</span>
          <span className="t-caption">
            page {current + 1} of {pages}
          </span>
        </Tile>
      </div>
      <div aria-hidden data-glance-rest className="glance-rest" />
      <span aria-hidden className="rest-label t-caption text-brass-400">
        rest here
      </span>
    </main>
  )
}
