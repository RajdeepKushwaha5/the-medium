import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isSpeaking, pickVoice, speak, stopSpeaking } from './speak.ts'

/** A speech engine that lets a test decide how each sentence ends. */
interface FakeUtterance {
  text: string
  lang: string
  rate: number
  voice: unknown
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
}

let current: FakeUtterance | null = null
const options = { language: 'en' as const, voiceURI: null, rate: 1 }

beforeEach(() => {
  current = null
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string
      lang = ''
      rate = 1
      voice: unknown = null
      onstart: (() => void) | null = null
      onend: (() => void) | null = null
      onerror: ((event: { error: string }) => void) | null = null
      constructor(text: string) {
        this.text = text
      }
    },
  )
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      speak: (u: FakeUtterance) => {
        current = u
      },
      cancel: vi.fn(),
      getVoices: () => [],
    },
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(window, 'speechSynthesis')
})

describe('speak resolves with how the sentence ended (R13.3)', () => {
  it('spoken: it reached the end', async () => {
    const result = speak('Hello.', options)
    expect(isSpeaking()).toBe(true)
    current?.onend?.()
    await expect(result).resolves.toBe('spoken')
    expect(isSpeaking()).toBe(false)
  })

  it('cancelled: it was cut off on purpose (canceled or interrupted)', async () => {
    const first = speak('One.', options)
    current?.onerror?.({ error: 'canceled' })
    await expect(first).resolves.toBe('cancelled')
    const second = speak('Two.', options)
    current?.onerror?.({ error: 'interrupted' })
    await expect(second).resolves.toBe('cancelled')
  })

  it('failed: the speech engine broke', async () => {
    const result = speak('Hello.', options)
    current?.onerror?.({ error: 'synthesis-failed' })
    await expect(result).resolves.toBe('failed')
    expect(isSpeaking()).toBe(false)
  })

  it('unsupported: this browser has no speech', async () => {
    Reflect.deleteProperty(window, 'speechSynthesis')
    await expect(speak('Hello.', options)).resolves.toBe('unsupported')
  })

  it('cancelled for an empty sentence, with nothing spoken', async () => {
    await expect(speak('   ', options)).resolves.toBe('cancelled')
    expect(current).toBeNull()
  })

  it('stopSpeaking cancels and clears the speaking state', () => {
    void speak('Hello.', options)
    expect(isSpeaking()).toBe(true)
    stopSpeaking()
    expect(isSpeaking()).toBe(false)
  })

  it('passes the language and the rate to the utterance', () => {
    void speak('नमस्ते', { language: 'hi', voiceURI: null, rate: 0.8 })
    expect(current?.rate).toBe(0.8)
    expect(current?.lang).toBe('hi-IN')
  })
})

describe('pickVoice with no network (emergency call for help)', () => {
  const voice = (name: string, lang: string, localService: boolean) => ({ name, lang, voiceURI: `uri-${name}`, localService, default: false }) as SpeechSynthesisVoice
  const remote = voice('Remote', 'en-IN', false)
  const local = voice('Local', 'en-GB', true)
  const setOnline = (online: boolean): void => {
    Object.defineProperty(navigator, 'onLine', { value: online, configurable: true })
  }
  afterEach(() => setOnline(true))
  it('prefers the first matching voice when online', () => {
    expect(pickVoice([remote, local], 'en', null)).toBe(remote)
  })
  it('prefers a voice that runs on the device when offline, even if it is later in the list', () => {
    setOnline(false)
    expect(pickVoice([remote, local], 'en', null)).toBe(local)
  })
  it('ignores a chosen server voice when offline and a local one fits', () => {
    setOnline(false)
    expect(pickVoice([remote, local], 'en', remote.voiceURI)).toBe(local)
  })
  it('still falls back to a server voice when no local voice fits the language', () => {
    setOnline(false)
    expect(pickVoice([remote, voice('Hindi local', 'hi-IN', true)], 'en', null)).toBe(remote)
  })
  it('returns null when nothing fits', () => {
    expect(pickVoice([local], 'hi', null)).toBeNull()
  })
})