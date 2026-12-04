/**
 * speak.ts
 * Thin wrapper over speechSynthesis (structure.md: components never touch the
 * browser API directly). It tracks whether The Medium is speaking so the
 * listener can pause and never transcribe its own voice (echo guard).
 */

import type { Language } from '@/profile/settingsSchema.ts'

export interface SpeakOptions {
  language: Language
  voiceURI: string | null
  rate: number
}

const LANG_TAGS: Record<Language, string[]> = {
  en: ['en-IN', 'en-GB', 'en-US', 'en'],
  hi: ['hi-IN', 'hi'],
}

let speaking = false
const listeners = new Set<(speaking: boolean) => void>()

function setSpeaking(next: boolean): void {
  if (speaking === next) return
  speaking = next
  for (const fn of listeners) fn(next)
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function isSpeaking(): boolean {
  return speaking
}

export function onSpeakingChange(fn: (speaking: boolean) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function listVoices(): SpeechSynthesisVoice[] {
  return isSpeechSupported() ? window.speechSynthesis.getVoices() : []
}

/**
 * The chosen voice if it still exists, else the best match for the language. With no network, a voice
 * that runs on this device is preferred over one that needs a server, so the call for help in an
 * emergency is still spoken. If no local voice fits the language, any fitting voice is tried.
 */
export function pickVoice(voices: SpeechSynthesisVoice[], language: Language, voiceURI: string | null): SpeechSynthesisVoice | null {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  const pools = offline ? [voices.filter((v) => v.localService), voices] : [voices]
  for (const pool of pools) {
    const chosen = voiceURI ? pool.find((v) => v.voiceURI === voiceURI) : undefined
    if (chosen && chosen.lang.toLowerCase().startsWith(language)) return chosen
    for (const tag of LANG_TAGS[language]) {
      const match = pool.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase()))
      if (match) return match
    }
  }
  return null
}/**
 * How a sentence ended: spoken to the end, cut off on purpose (Stop, or a newer sentence),
 * not spoken because this browser cannot, or not spoken because the speech engine failed.
 * The board shows the sentence large when it was not spoken (board-ui R13.3).
 */
export type SpeakResult = 'spoken' | 'cancelled' | 'unsupported' | 'failed'

/** Speech errors that mean somebody stopped the speech, not that it broke. */
const CANCEL_ERRORS = new Set(['canceled', 'interrupted'])

/** Speaks text and resolves with how it ended. Never rejects. */
export function speak(text: string, opts: SpeakOptions): Promise<SpeakResult> {
  const clean = text.trim()
  if (clean.length === 0) return Promise.resolve('cancelled')
  if (!isSpeechSupported()) return Promise.resolve('unsupported')
  const synth = window.speechSynthesis
  synth.cancel()
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(clean)
    const voice = pickVoice(synth.getVoices(), opts.language, opts.voiceURI)
    if (voice) utterance.voice = voice
    utterance.lang = voice?.lang ?? LANG_TAGS[opts.language][0] ?? 'en-IN'
    utterance.rate = opts.rate

    const done = (result: SpeakResult): void => {
      setSpeaking(false)
      resolve(result)
    }
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => done('spoken')
    utterance.onerror = (event) => done(CANCEL_ERRORS.has(event.error) ? 'cancelled' : 'failed')
    // Mark as speaking right away so the listener pauses before the first sound.
    setSpeaking(true)
    synth.speak(utterance)
  })
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return
  window.speechSynthesis.cancel()
  setSpeaking(false)
}
