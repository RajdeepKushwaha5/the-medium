/**
 * useConversation.ts
 * Conversation state for the board.
 *
 * When the partner speaks, offline suggestions appear at once (never an empty
 * board), then, if cloud suggestions are on, AI replies replace them when
 * they arrive. A late AI answer to an older question is ignored. New replies
 * never replace the tiles under the speaker's pointer while a selection is
 * building: they wait until the progress ring is back at zero (board-ui R9.2).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { rankOffline, type Suggestion } from '@/suggest/ranking.ts'
import { fetchAiReplies } from '@/suggest/modelClient.ts'
import { profileStore } from '@/profile/profileStore.ts'
import { useProfile } from '@/profile/useProfile.ts'
import type { Settings, SpeakerData } from '@/profile/settingsSchema.ts'
import { speak, stopSpeaking } from '@/voice/speak.ts'
import type { Turn } from '../../shared/suggestSchema.ts'

const HISTORY_LIMIT = 30
const HISTORY_SENT = 6
/** A sentence that could not be spoken stays on screen this long, so the partner can read it (R13.3). */
export const SPEAK_FAILED_MS = 8000

export interface Conversation {
  heard: string
  history: Turn[]
  suggestions: Suggestion[]
  thinking: boolean
  /** Whether the last request for smart replies returned replies. null before the first request. */
  lastRequestOk: boolean | null
  /** A sentence is being spoken aloud now. */
  speaking: boolean
  /** The sentence being spoken, or the one that could not be spoken. Empty when neither. */
  spokenText: string
  /** The last sentence could not be spoken (no speech in this browser, or the engine failed). */
  speakFailed: boolean
  partnerSaid: (text: string) => void
  say: (text: string, suggestionId?: string) => void
  repeatLast: () => void
  /** Cuts off the speech now. */
  stop: () => void
}

interface Spoken {
  text: string
  failed: boolean
}

export function useConversation(settings: Settings, speaker: SpeakerData): Conversation {
  const [heard, setHeard] = useState('')
  const [history, setHistory] = useState<Turn[]>([])
  // How often each bank phrase was chosen. It lives in the profile, which saves it (R24).
  const usage = useProfile((p) => p.usage)
  const [thinking, setThinking] = useState(false)
  const [lastRequestOk, setLastRequestOk] = useState<boolean | null>(null)
  const [spoken, setSpoken] = useState<Spoken | null>(null)
  const requestId = useRef(0)
  const personal = speaker.usualPhrases
  const rank = useCallback(
    (text: string): Suggestion[] => rankOffline({ heard: text, language: settings.language, usage, personal }),
    // personal is the profile's list of usual phrases; its identity changes only when the list does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.language, usage, speaker.usualPhrases],
  )
  const [suggestions, setSuggestions] = useState<Suggestion[]>(() => rank(''))

  // Replies that arrive while a selection is building wait here (R9.2).
  const progress = useRef(0)
  const waiting = useRef<Suggestion[] | null>(null)
  useEffect(
    () =>
      engine.onFrame((frame) => {
        progress.current = frame.progress
        if (frame.progress === 0 && waiting.current) {
          const next = waiting.current
          waiting.current = null
          setSuggestions(next)
        }
      }),
    [],
  )
  /** Replies that arrive by themselves. They wait while the pointer is mid selection. */
  const arrive = useCallback((next: Suggestion[]): void => {
    if (progress.current > 0) {
      waiting.current = next
    } else {
      waiting.current = null
      setSuggestions(next)
    }
  }, [])
  /** Replies the speaker asked for (after choosing one): at once. */
  const replaceNow = useCallback((next: Suggestion[]): void => {
    waiting.current = null
    setSuggestions(next)
  }, [])

  // Language or profile changes re-rank what is on screen.
  useEffect(() => {
    requestId.current += 1
    setThinking(false)
    replaceNow(rank(heard))
    // Only re-rank when the inputs to ranking change, not on every new utterance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.language, speaker.usualPhrases])

  const partnerSaid = useCallback(
    (text: string) => {
      const clean = text.trim()
      if (!clean) return
      const nextHistory: Turn[] = [...history, { who: 'partner' as const, text: clean }].slice(-HISTORY_LIMIT)
      setHeard(clean)
      setHistory(nextHistory)
      arrive(rank(clean))
      if (!settings.cloudSuggestions) {
        requestId.current += 1
        setThinking(false)
        return
      }
      const id = ++requestId.current
      setThinking(true)
      void fetchAiReplies({
        heard: clean,
        history: nextHistory.slice(-HISTORY_SENT - 1, -1),
        // api/suggest only prompts Gemini in English or Hindi today (shared/suggestSchema.ts
        // SuggestLanguage); a language pack beyond those two still works fully offline (R2
        // onwards), it just has no smart reply prompt yet, so it falls back to English there,
        // the same way the server itself treats anything that is not 'hi' (language-packs spec).
        language: settings.language === 'hi' ? 'hi' : 'en',
        speaker: {
          name: speaker.name,
          people: speaker.people,
          likes: speaker.likes,
          phrases: personal,
        },
      }).then((replies) => {
        if (id !== requestId.current) return
        setThinking(false)
        setLastRequestOk(replies !== null)
        if (replies) arrive(replies.map((r, i) => ({ id: `ai-${id}-${i}`, text: r, source: 'ai' as const })))
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, rank, arrive, settings.cloudSuggestions, settings.language, speaker.name, speaker.people, speaker.likes, speaker.usualPhrases],
  )

  // Speaking: the sentence stays visible while it is spoken, and for a while if it could not be.
  const speechToken = useRef(0)
  const failTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearFailTimer = useCallback((): void => {
    if (failTimer.current !== null) {
      clearTimeout(failTimer.current)
      failTimer.current = null
    }
  }, [])
  useEffect(() => clearFailTimer, [clearFailTimer])

  const speakText = useCallback(
    (text: string): void => {
      const token = ++speechToken.current
      clearFailTimer()
      setSpoken({ text, failed: false })
      void speak(text, { language: settings.language, voiceURI: settings.voiceURI, rate: settings.speechRate }).then((result) => {
        // A newer sentence, or Stop, took over.
        if (token !== speechToken.current) return
        if (result === 'unsupported' || result === 'failed') {
          setSpoken({ text, failed: true })
          failTimer.current = setTimeout(() => {
            failTimer.current = null
            if (token === speechToken.current) setSpoken(null)
          }, SPEAK_FAILED_MS)
        } else {
          setSpoken(null)
        }
      })
    },
    [clearFailTimer, settings.language, settings.voiceURI, settings.speechRate],
  )

  const say = useCallback(
    (text: string, suggestionId?: string) => {
      const clean = text.trim()
      if (!clean) return
      speakText(clean)
      setHistory((h) => [...h, { who: 'speaker' as const, text: clean }].slice(-HISTORY_LIMIT))
      if (suggestionId && !suggestionId.startsWith('ai-')) {
        profileStore.update((p) => ({ usage: { ...p.usage, [suggestionId]: (p.usage[suggestionId] ?? 0) + 1 } }))
      }
      // The question is answered: the board goes back to general replies.
      requestId.current += 1
      setThinking(false)
      setHeard('')
      replaceNow(rank(''))
    },
    [rank, speakText, replaceNow],
  )

  const repeatLast = useCallback(() => {
    const last = [...history].reverse().find((t) => t.who === 'speaker')
    if (last) speakText(last.text)
  }, [history, speakText])

  const stop = useCallback(() => {
    speechToken.current += 1
    clearFailTimer()
    stopSpeaking()
    setSpoken(null)
  }, [clearFailTimer])

  return {
    heard,
    history,
    suggestions,
    thinking,
    lastRequestOk,
    speaking: spoken !== null && !spoken.failed,
    spokenText: spoken?.text ?? '',
    speakFailed: spoken?.failed ?? false,
    partnerSaid,
    say,
    repeatLast,
    stop,
  }
}
