import type { ReactNode } from 'react'
import type { Language } from '@/profile/settingsSchema.ts'
import { Icon } from './icons.tsx'
import type { ReplySourceChip } from './replySource.ts'

export const WAITING_TEXT = 'Waiting for someone to speak.'
export const THINKING_TEXT = 'Finding replies in your voice...'
export const SPEAK_FAILED_TEXT = 'This browser cannot speak aloud. Show this to the person with you.'

interface StripProps {
  /** The last thing the partner said, in full. */
  heard: string
  /** What the partner is saying right now, not yet final. */
  interim: string
  lang: Language
  /** Why these replies: smart, or offline and the reason. */
  chip: ReplySourceChip
  /** Smart replies are being fetched. */
  thinking: boolean
  /** The sentence being spoken, or the one that could not be spoken. Empty when neither. */
  spokenText: string
  speaking: boolean
  speakFailed: boolean
  /** Why listening does not work, in plain words. */
  micError: string | null
  /** Glance mode: no rail, so the caregiver tiles sit at the end of the strip. */
  glance?: boolean
  /** The caregiver tiles, in glance mode. */
  children?: ReactNode
}

/**
 * "They said": the partner's words at the top of the board (R8.2). While a sentence is spoken it
 * shows that sentence large instead, so the partner can read it as well as hear it (R13.1), and
 * when the browser cannot speak it keeps the sentence and says so (R13.3).
 */
export function Strip({ heard, interim, lang, chip, thinking, spokenText, speaking, speakFailed, micError, glance = false, children }: StripProps) {
  const showSpoken = speaking || speakFailed
  const label = showSpoken ? 'Speaking' : 'They said'
  let body: ReactNode
  if (showSpoken) {
    body = <span className="text-brass-300">{spokenText}</span>
  } else if (interim) {
    body = <span className="italic text-parchment-muted">{interim}</span>
  } else if (heard) {
    body = heard
  } else {
    body = <span className="text-parchment-muted">{WAITING_TEXT}</span>
  }
  return (
    <section aria-label="What they said" data-strip className={`board-strip strip-panel${glance ? ' strip-glance' : ''}`}>
      <div data-strip-text-block className="flex min-w-0 flex-1 flex-col justify-center">
        <div className="flex min-w-0 items-center gap-3">
          <span className="t-eyebrow shrink-0 text-brass-400">{label}</span>
          {speaking && (
            <span data-speaking-bars aria-hidden className="speaking-bars shrink-0">
              <span className="speaking-bar" />
              <span className="speaking-bar" />
              <span className="speaking-bar" />
            </span>
          )}
          {speakFailed ? (
            <span className="chip chip-warn t-caption">
              <Icon name="warning" size={18} />
              <span>{SPEAK_FAILED_TEXT}</span>
            </span>
          ) : thinking ? (
            <span className="chip t-caption" data-chip="thinking">
              <Icon name="cloud" size={18} className="text-glow" />
              <span className="text-glow">{THINKING_TEXT}</span>
            </span>
          ) : (
            <span className={`chip t-caption ${chip.id === 'smart' ? '' : 'chip-warn'}`} data-chip={chip.id}>
              <Icon name={chip.id === 'smart' ? 'cloud' : 'cloud-off'} size={18} />
              <span>{chip.text}</span>
            </span>
          )}
          {micError && !showSpoken && (
            <span className="chip chip-warn t-caption" data-mic-error>
              <Icon name="mic-off" size={18} />
              <span className="text-ember">{micError}</span>
            </span>
          )}
        </div>
        <p lang={lang} aria-hidden className="t-partner mt-0.5 line-clamp-2 text-parchment" data-strip-text>
          {body}
        </p>
      </div>
      {children && <div className="strip-tiles">{children}</div>}
      {/* The whole sentence, not shortened, for assistive technology (R8.3). */}
      <span role="status" className="sr-only">
        {heard}
      </span>
    </section>
  )
}
