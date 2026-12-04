import type { Language } from '@/profile/settingsSchema.ts'
import type { Suggestion } from '@/suggest/ranking.ts'
import { replyFontSize } from './replyFont.ts'
import { Tile } from './Tile.tsx'

/** A small note under a reply that tells where it came from (R9.1). */
export function sourceNote(s: Suggestion): string | null {
  if (s.source === 'ai') return 'suggested'
  if (s.source === 'personal') return 'your words'
  return null
}

interface RepliesProps {
  suggestions: Suggestion[]
  /** Smart replies are being fetched: a ribbon shimmers above the grid while the offline replies stay usable. */
  thinking: boolean
  language: Language
  /** The sentence being spoken now, if any. Its tile stays lit and full contrast while the others dim. */
  speakingText?: string | null
  onChoose: (text: string, id: string) => void
}

/**
 * Four reply tiles in a 2 by 2 grid (R9.1). Each reply is a dark plaque with the sentence
 * left aligned in the `reply` size, stepped down for long ones (R9.6). A new set of replies mounts
 * new tiles, which fade in over 200 ms (instant under reduced motion).
 */
export function Replies({ suggestions, thinking, language, speakingText = null, onChoose }: RepliesProps) {
  return (
    <div className="reply-grid board-dim-tiles" data-page="replies">
      {thinking && <div aria-hidden data-ribbon className="reply-ribbon shimmer" />}
      {suggestions.map((s, i) => {
        const note = sourceNote(s)
        const speaking = speakingText !== null && s.text === speakingText && suggestions.findIndex((x) => x.text === speakingText) === i
        return (
          <Tile
            key={`${s.id}-${i}`}
            id={`reply-${i}`}
            tone={speaking ? 'lit' : 'plaque'}
            lang={language}
            className={`tile-reply crossfade${note ? ' has-source' : ''}${speaking ? ' is-speaking' : ''}`}
            label={note ? `${s.text} (${note})` : undefined}
            onSelect={() => onChoose(s.text, s.id)}
            corner={
              <>
                {speaking && (
                  <span data-reply-speaking aria-hidden className="speaking-bars tile-speaking">
                    <span className="speaking-bar" />
                    <span className="speaking-bar" />
                    <span className="speaking-bar" />
                  </span>
                )}
                {note && (
                  <span data-source-chip className="tile-source t-caption">
                    {note}
                  </span>
                )}
              </>
            }
          >
            <span className="t-reply" style={{ fontSize: replyFontSize(s.text) }}>
              {s.text}
            </span>
          </Tile>
        )
      })}
    </div>
  )
}
