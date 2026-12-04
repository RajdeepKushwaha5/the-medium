import { useMemo, useState, type CSSProperties } from 'react'
import { useViewportSize } from '@/app/density.ts'
import type { Language } from '@/profile/settingsSchema.ts'
import { completeWord, predictWords } from '@/suggest/predict.ts'
import { Tile } from './Tile.tsx'
import { spellLayoutForWidth, SYMBOL_KEYS, type Slot } from './spellLayout.ts'
import { addLetter, addMark, addSpace, deleteLast } from './spellText.ts'

export const SPELL_PLACEHOLDER = 'Spell a word, letter by letter.'

interface SpellProps {
  /** Extra classes for the root: the wood surface, hiding the mouse cursor, and the dim state. */
  className?: string
  /** The message so far. The board keeps it, so Back does not lose it. */
  message: string
  onMessage: (next: string) => void
  /** Words from the speaker's profile (people, likes) that prediction should know. */
  personalWords: string[]
  /** The speaker's language, so word prediction uses the matching pack's common words
   * (language-packs spec, task 7). Defaults to English for any caller written before this field
   * existed, keeping R2.1 (no visible change). */
  language?: Language
  /** Speak the message. The board clears it and returns to the replies. */
  onSpeak: (text: string) => void
  onBack: () => void
  /**
   * Raises the emergency alert. The letter board (and its symbols page) are the one part of the
   * board where no other Call for help tile is reachable: the mouse and switch sources have no
   * gaze based emergency gesture, and this page has no rail (review-three-chairs O-01... B-01).
   */
  onHelp: () => void
}

function place(slot: Slot): CSSProperties {
  return { gridColumn: `${slot.col} / span ${slot.span}`, gridRow: slot.row }
}

/**
 * The letter board (R11): the whole window, a message bar, then the key grid. At 1280 px wide and
 * more the grid is 10 columns by 4 rows, below that 7 by 5, so every key is 120 px or more.
 * More opens a page with the marks and Clear.
 */
export function Spell({ className = 'wood', message, onMessage, personalWords, language = 'en', onSpeak, onBack, onHelp }: SpellProps) {
  const { width } = useViewportSize()
  const layout = useMemo(() => spellLayoutForWidth(width), [width])
  const [symbols, setSymbols] = useState(false)
  const predictions = predictWords(message, personalWords, language)
  const canSpeak = message.trim().length > 0

  const bar = (
    <div className="message-bar" data-message-bar role="status" aria-live="polite" aria-label="Message so far">
      <span className="message-text">
        {message ? (
          <span className="t-partner whitespace-pre text-parchment">{message}</span>
        ) : (
          <span className="t-partner whitespace-pre text-parchment-muted">{SPELL_PLACEHOLDER}</span>
        )}
      </span>
      <span aria-hidden className="caret" />
    </div>
  )

  if (symbols) {
    return (
      <div className={`board board-spell ${className}`} data-page="spell-symbols">
        {bar}
        <div className="spell-grid" style={{ '--cols': 4, '--rows': 2 } as CSSProperties}>
          {SYMBOL_KEYS.map((k) => (
            <Tile key={k.id} id={k.id} tone="brass" className="tile-key" onSelect={() => onMessage(addMark(message, k.append))}>
              <span className="t-key-letter">{k.label}</span>
            </Tile>
          ))}
          <Tile id="key-clear" tone="brass" className="tile-key" onSelect={() => onMessage('')}>
            <span className="t-key-label">Clear</span>
          </Tile>
          <Tile id="sym-back" tone="brass" className="tile-key" onSelect={() => setSymbols(false)}>
            <span className="t-key-label">Back</span>
          </Tile>
          <Tile id="sym-help" tone="danger" className="tile-key" onSelect={onHelp}>
            <span className="t-key-label">Call for help</span>
          </Tile>
        </div>
      </div>
    )
  }

  return (
    <div className={`board board-spell ${className}`} data-page="spell" data-columns={layout.columns}>
      {bar}
      <div className="spell-grid" style={{ '--cols': layout.columns, '--rows': layout.rows } as CSSProperties}>
        {layout.slots.map((slot) => {
          const style = place(slot)
          switch (slot.kind) {
            case 'prediction': {
              const word = predictions[slot.index ?? 0]
              return word ? (
                <Tile
                  key={`${slot.id}-${word}`}
                  id={slot.id}
                  style={style}
                  tone="plaque"
                  className="tile-key"
                  label={word}
                  onSelect={() => onMessage(completeWord(message, word))}
                >
                  <span className="t-key-label tile-ellipsis" aria-hidden>
                    {word}
                  </span>
                </Tile>
              ) : null
            }
            case 'letter':
              return (
                <Tile key={slot.id} id={slot.id} style={style} tone="brass" className="tile-key" onSelect={() => onMessage(addLetter(message, slot.letter ?? ''))}>
                  <span className="t-key-letter">{slot.letter}</span>
                </Tile>
              )
            case 'space':
              return (
                <Tile key={slot.id} id={slot.id} style={style} tone="brass" className="tile-key" onSelect={() => onMessage(addSpace(message))}>
                  <span className="t-key-label">Space</span>
                </Tile>
              )
            case 'delete':
              return (
                <Tile key={slot.id} id={slot.id} style={style} tone="brass" className="tile-key" onSelect={() => onMessage(deleteLast(message))}>
                  <span className="t-key-label">Delete</span>
                </Tile>
              )
            case 'back':
              return (
                <Tile key={slot.id} id={slot.id} style={style} tone="brass" className="tile-key" onSelect={onBack}>
                  <span className="t-key-label">Back</span>
                </Tile>
              )
            case 'more':
              return (
                <Tile key={slot.id} id={slot.id} style={style} tone="brass" className="tile-key" onSelect={() => setSymbols(true)}>
                  <span className="t-key-label">More</span>
                </Tile>
              )
            case 'speak':
              return (
                <Tile key={slot.id} id={slot.id} style={style} tone="lit" className="tile-key" disabled={!canSpeak} onSelect={() => onSpeak(message)}>
                  <span className="t-key-label">Speak</span>
                </Tile>
              )
          }
        })}
      </div>
    </div>
  )
}
