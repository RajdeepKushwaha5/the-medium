/**
 * useTourConversation.ts
 * Conversation state for the 60 second tour (board-ui "Try it in 60 seconds"). Shaped like the
 * real `Conversation` so the tour can reuse `Strip`, `Replies` and `HistoryStrip` as they are, but
 * it never touches the profile, never counts phrase usage and never calls the network or the
 * offline ranking pipeline: the replies are the fixed, labelled script in `script.ts`.
 *
 * It advances one exchange at a time: show the question (and speak it), then the four recorded
 * replies, then wait for a choice. After the last exchange it reports `done`.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Turn } from '../../shared/suggestSchema.ts'
import type { Suggestion } from '@/suggest/ranking.ts'
import { speak, stopSpeaking } from '@/voice/speak.ts'
import { TOUR_SCRIPT, type TourExchange } from './script.ts'

export interface TourConversation {
  heard: string
  history: Turn[]
  suggestions: Suggestion[]
  thinking: false
  speaking: boolean
  spokenText: string
  speakFailed: boolean
  /** True once the last exchange has been answered. */
  done: boolean
  /** How many exchanges have been answered. */
  answered: number
  total: number
  say: (text: string) => void
  stop: () => void
}

function repliesOf(exchange: TourExchange): Suggestion[] {
  return exchange.replies.map((text, i) => ({ id: `tour-${exchange.id}-${i}`, text, source: 'bank' as const }))
}

/**
 * `partnerVoiceURI` lets the question be spoken in a different voice from the reply, when one is
 * available, so the tour sounds like two people (board-ui "a different voice ... if one is
 * available"). `null` means no second voice was found; the question then uses the same voice.
 */
export function useTourConversation(language: 'en' | 'hi', partnerVoiceURI: string | null): TourConversation {
  const [index, setIndex] = useState(0)
  const [history, setHistory] = useState<Turn[]>([])
  const [spoken, setSpoken] = useState<{ text: string; failed: boolean } | null>(null)
  const token = useRef(0)
  const asked = useRef(-1)

  const exchange = TOUR_SCRIPT[index]
  const done = exchange === undefined

  // Each new exchange is asked once: the question joins the strip and the history, and is spoken.
  useEffect(() => {
    if (!exchange || asked.current === index) return
    asked.current = index
    setHistory((h) => [...h, { who: 'partner' as const, text: exchange.question }])
    void speak(exchange.question, { language, voiceURI: partnerVoiceURI, rate: 1 })
  }, [exchange, index, language, partnerVoiceURI])

  const say = useCallback(
    (text: string): void => {
      const clean = text.trim()
      if (!clean || done) return
      const mine = ++token.current
      setSpoken({ text: clean, failed: false })
      setHistory((h) => [...h, { who: 'speaker' as const, text: clean }])
      void speak(clean, { language, voiceURI: null, rate: 0.95 }).then((result) => {
        if (mine !== token.current) return
        setSpoken(result === 'spoken' || result === 'cancelled' ? null : { text: clean, failed: true })
      })
      setIndex((i) => i + 1)
    },
    [language, done],
  )

  const stop = useCallback((): void => {
    token.current += 1
    stopSpeaking()
    setSpoken(null)
  }, [])

  return {
    heard: exchange?.question ?? '',
    history,
    suggestions: exchange ? repliesOf(exchange) : [],
    thinking: false,
    speaking: spoken !== null && !spoken.failed,
    spokenText: spoken?.text ?? '',
    speakFailed: spoken?.failed ?? false,
    done,
    answered: Math.min(index, TOUR_SCRIPT.length),
    total: TOUR_SCRIPT.length,
    say,
    stop,
  }
}
