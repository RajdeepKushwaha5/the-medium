/**
 * useConversation.ts
 * Conversation state for the board.
 *
 * When the partner speaks, offline suggestions appear at once (never an empty
 * board), then, if cloud suggestions are on, AI replies replace them when
 * they arrive. A late AI answer to an older question is ignored.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { rankOffline, type Suggestion } from '@/suggest/ranking.ts'
import { fetchAiReplies } from '@/suggest/modelClient.ts'
import { listOf, type Settings, type SpeakerDetails } from '@/settings/store.ts'
import { speak } from '@/voice/speak.ts'
import type { Turn } from '../../shared/suggestSchema.ts'

const USAGE_KEY = 'planchette:usage:v1'
const HISTORY_LIMIT = 30
const HISTORY_SENT = 6

function loadUsage(): Record<string, number> {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(USAGE_KEY) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(
      Object.entries(raw as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === 'number'),
    )
  } catch {
    return {}
  }
}

function saveUsage(usage: Record<string, number>): void {
  try {
    window.localStorage.setItem(USAGE_KEY, JSON.stringify(usage))
  } catch {
    // Storage blocked: usage only lasts this session.
  }
}

export interface Conversation {
  heard: string
  history: Turn[]
  suggestions: Suggestion[]
  thinking: boolean
  partnerSaid: (text: string) => void
  say: (text: string, suggestionId?: string) => void
  repeatLast: () => void
}

export function useConversation(settings: Settings, speaker: SpeakerDetails): Conversation {
  const [heard, setHeard] = useState('')
  const [history, setHistory] = useState<Turn[]>([])
  const [usage, setUsage] = useState<Record<string, number>>(loadUsage)
  const [thinking, setThinking] = useState(false)
  const requestId = useRef(0)

  const personal = listOf(speaker.phrases)
  const rank = useCallback(
    (text: string): Suggestion[] => rankOffline({ heard: text, language: settings.language, usage, personal }),
    // personal is derived from speaker.phrases; listing the string keeps the dependency stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.language, usage, speaker.phrases],
  )

  const [suggestions, setSuggestions] = useState<Suggestion[]>(() => rank(''))

  // Language or profile changes re-rank what is on screen.
  useEffect(() => {
    requestId.current += 1
    setThinking(false)
    setSuggestions(rank(heard))
    // Only re-rank when the inputs to ranking change, not on every new utterance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.language, speaker.phrases])

  const partnerSaid = useCallback(
    (text: string) => {
      const clean = text.trim()
      if (!clean) return
      const nextHistory: Turn[] = [...history, { who: 'partner' as const, text: clean }].slice(-HISTORY_LIMIT)
      setHeard(clean)
      setHistory(nextHistory)
      setSuggestions(rank(clean))

      if (!settings.cloudSuggestions) {
        setThinking(false)
        return
      }
      const id = ++requestId.current
      setThinking(true)
      void fetchAiReplies({
        heard: clean,
        history: nextHistory.slice(-HISTORY_SENT - 1, -1),
        language: settings.language,
        speaker: {
          name: speaker.name,
          people: listOf(speaker.people),
          likes: listOf(speaker.likes),
          phrases: personal,
        },
      }).then((replies) => {
        if (id !== requestId.current) return
        setThinking(false)
        if (replies) setSuggestions(replies.map((r, i) => ({ id: `ai-${id}-${i}`, text: r, source: 'ai' as const })))
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, rank, settings.cloudSuggestions, settings.language, speaker.name, speaker.people, speaker.likes, speaker.phrases],
  )

  const say = useCallback(
    (text: string, suggestionId?: string) => {
      const clean = text.trim()
      if (!clean) return
      void speak(clean, { language: settings.language, voiceURI: settings.voiceURI, rate: settings.speechRate })
      setHistory((h) => [...h, { who: 'speaker' as const, text: clean }].slice(-HISTORY_LIMIT))
      if (suggestionId && !suggestionId.startsWith('ai-')) {
        setUsage((u) => {
          const next = { ...u, [suggestionId]: (u[suggestionId] ?? 0) + 1 }
          saveUsage(next)
          return next
        })
      }
      // The question is answered: the board goes back to general replies.
      requestId.current += 1
      setThinking(false)
      setHeard('')
      setSuggestions(rank(''))
    },
    [rank, settings.language, settings.voiceURI, settings.speechRate],
  )

  const repeatLast = useCallback(() => {
    const last = [...history].reverse().find((t) => t.who === 'speaker')
    if (last) void speak(last.text, { language: settings.language, voiceURI: settings.voiceURI, rate: settings.speechRate })
  }, [history, settings.language, settings.voiceURI, settings.speechRate])

  return { heard, history, suggestions, thinking, partnerSaid, say, repeatLast }
}
