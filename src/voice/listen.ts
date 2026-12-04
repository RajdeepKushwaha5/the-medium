/**
 * listen.ts
 * Transcribes the conversation partner with the Web Speech API.
 *
 * - Restarts itself when the browser ends a session after silence.
 * - Echo guard: pauses while The Medium is speaking and resumes a moment
 *   after, so the speaker's own replies are never heard as the partner.
 * - Reports "unsupported" cleanly (Firefox), and the board then offers a
 *   text box for the partner instead.
 */

import { useSyncExternalStore } from 'react'
import type { Language } from '@/profile/settingsSchema.ts'
import { onSpeakingChange } from './speak.ts'

// Minimal typings: the Web Speech recognition API is not in TypeScript's DOM lib.
interface RecognitionAlternative { transcript: string }
interface RecognitionResult { isFinal: boolean; 0: RecognitionAlternative }
interface RecognitionEvent { resultIndex: number; results: ArrayLike<RecognitionResult> }
interface RecognitionErrorEvent { error: string }
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionCtor = new () => Recognition

export interface ListenState {
  supported: boolean
  active: boolean
  /** True while paused by the echo guard. */
  paused: boolean
  interim: string
  error: string | null
}

const RESUME_AFTER_SPEAKING_MS = 350
const RESTART_DELAY_MS = 250

const LANG_TAG: Record<Language, string> = { en: 'en-IN', hi: 'hi-IN' }

function getCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

class PartnerListener {
  private state: ListenState = {
    supported: typeof window !== 'undefined' && getCtor() !== null,
    active: false,
    paused: false,
    interim: '',
    error: null,
  }
  private readonly listeners = new Set<() => void>()
  private readonly heard = new Set<(text: string) => void>()
  private recognition: Recognition | null = null
  private wanted = false
  private language: Language = 'en'
  private resumeTimer: number | null = null

  constructor() {
    if (typeof window === 'undefined') return
    onSpeakingChange((speaking) => (speaking ? this.pauseForSpeech() : this.resumeAfterSpeech()))
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getState = (): ListenState => this.state

  onHeard(fn: (text: string) => void): () => void {
    this.heard.add(fn)
    return () => this.heard.delete(fn)
  }

  private patch(next: Partial<ListenState>): void {
    this.state = { ...this.state, ...next }
    for (const fn of this.listeners) fn()
  }

  start(language: Language): void {
    if (!this.state.supported) return
    const langChanged = language !== this.language
    this.language = language
    this.wanted = true
    if (langChanged && this.recognition) this.recognition.abort()
    if (!this.state.paused) this.open()
  }

  stop(): void {
    this.wanted = false
    if (this.resumeTimer !== null) window.clearTimeout(this.resumeTimer)
    this.recognition?.abort()
    this.recognition = null
    this.patch({ active: false, interim: '' })
  }

  private open(): void {
    if (this.recognition || !this.wanted) return
    const Ctor = getCtor()
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = LANG_TAG[this.language]
    rec.continuous = true
    rec.interimResults = true

    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i]
        if (!result) continue
        const text = result[0].transcript.trim()
        if (result.isFinal) {
          if (text) for (const fn of this.heard) fn(text)
        } else {
          interim += `${text} `
        }
      }
      this.patch({ interim: interim.trim() })
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.wanted = false
        this.patch({ error: 'Microphone access was blocked, so The Medium cannot hear the conversation.' })
      } else if (e.error === 'network') {
        this.patch({ error: 'Speech recognition needs an internet connection in this browser.' })
      }
      // "no-speech" and "aborted" are normal; onend restarts if still wanted.
    }
    rec.onend = () => {
      this.recognition = null
      this.patch({ active: false, interim: '' })
      if (this.wanted && !this.state.paused) {
        window.setTimeout(() => this.open(), RESTART_DELAY_MS)
      }
    }

    try {
      rec.start()
      this.recognition = rec
      this.patch({ active: true, error: null })
    } catch {
      this.recognition = null
    }
  }

  private pauseForSpeech(): void {
    if (this.resumeTimer !== null) window.clearTimeout(this.resumeTimer)
    this.patch({ paused: true, interim: '' })
    this.recognition?.abort()
    this.recognition = null
  }

  private resumeAfterSpeech(): void {
    if (this.resumeTimer !== null) window.clearTimeout(this.resumeTimer)
    this.resumeTimer = window.setTimeout(() => {
      this.patch({ paused: false })
      this.open()
    }, RESUME_AFTER_SPEAKING_MS)
  }
}

export const partnerListener = new PartnerListener()

export function useListenState(): ListenState {
  return useSyncExternalStore(partnerListener.subscribe, partnerListener.getState, partnerListener.getState)
}
