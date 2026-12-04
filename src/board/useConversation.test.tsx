import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_DEVICE_SETTINGS, type Settings, type SpeakerData } from '@/profile/settingsSchema.ts'
import type { SpeakResult } from '@/voice/speak.ts'
import { SPEAK_FAILED_MS, useConversation } from './useConversation.ts'

const mocks = vi.hoisted(() => ({
  frameListeners: new Set<(f: { progress: number }) => void>(),
  fetchAiReplies: vi.fn(),
  speak: vi.fn(),
  stopSpeaking: vi.fn(),
}))

vi.mock('@/input/inputEngine.ts', () => ({
  engine: {
    onFrame: (fn: (f: { progress: number }) => void) => {
      mocks.frameListeners.add(fn)
      return () => mocks.frameListeners.delete(fn)
    },
  },
}))
vi.mock('@/suggest/modelClient.ts', () => ({ fetchAiReplies: mocks.fetchAiReplies }))
vi.mock('@/voice/speak.ts', () => ({ speak: mocks.speak, stopSpeaking: mocks.stopSpeaking }))

const cloud: Settings = { ...DEFAULT_DEVICE_SETTINGS, language: 'en', cloudSuggestions: true }
const offline: Settings = { ...cloud, cloudSuggestions: false }
const speaker: SpeakerData = { name: 'Ravi', language: 'en', people: [], likes: [], usualPhrases: [] }

function progress(value: number): void {
  act(() => {
    for (const fn of [...mocks.frameListeners]) fn({ progress: value })
  })
}

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

beforeEach(() => {
  mocks.frameListeners.clear()
  mocks.fetchAiReplies.mockReset()
  mocks.speak.mockReset()
  mocks.stopSpeaking.mockReset()
  mocks.speak.mockResolvedValue('spoken' satisfies SpeakResult)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('offline first, then smart replies (R9.2, R9.3, R9.5)', () => {
  it('shows four general replies before anyone has spoken', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    expect(result.current.suggestions).toHaveLength(4)
    expect(result.current.thinking).toBe(false)
    expect(result.current.lastRequestOk).toBeNull()
  })

  it('shows offline replies at once and marks thinking while the request is pending', async () => {
    const pending = deferred<string[] | null>()
    mocks.fetchAiReplies.mockReturnValue(pending.promise)
    const { result } = renderHook(() => useConversation(cloud, speaker))
    act(() => result.current.partnerSaid('Do you want some tea?'))
    expect(result.current.heard).toBe('Do you want some tea?')
    expect(result.current.thinking).toBe(true)
    expect(result.current.suggestions).toHaveLength(4)
    expect(result.current.suggestions.every((s) => s.source !== 'ai')).toBe(true)
    await act(async () => {
      pending.resolve(['One.', 'Two.', 'Three.', 'Four.'])
    })
    expect(result.current.thinking).toBe(false)
    expect(result.current.lastRequestOk).toBe(true)
    expect(result.current.suggestions.map((s) => s.text)).toEqual(['One.', 'Two.', 'Three.', 'Four.'])
    expect(result.current.suggestions.every((s) => s.source === 'ai')).toBe(true)
  })

  it('keeps the offline replies and remembers the failure when the request returns nothing', async () => {
    mocks.fetchAiReplies.mockResolvedValue(null)
    const { result } = renderHook(() => useConversation(cloud, speaker))
    await act(async () => result.current.partnerSaid('Are you in pain?'))
    expect(result.current.thinking).toBe(false)
    expect(result.current.lastRequestOk).toBe(false)
    expect(result.current.suggestions).toHaveLength(4)
    expect(result.current.suggestions.every((s) => s.source !== 'ai')).toBe(true)
  })

  it('makes no request when the smart replies switch is off', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.partnerSaid('Hello'))
    expect(mocks.fetchAiReplies).not.toHaveBeenCalled()
    expect(result.current.thinking).toBe(false)
  })

  it('ignores a late answer to an older question', async () => {
    const first = deferred<string[] | null>()
    const second = deferred<string[] | null>()
    mocks.fetchAiReplies.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { result } = renderHook(() => useConversation(cloud, speaker))
    act(() => result.current.partnerSaid('First question?'))
    act(() => result.current.partnerSaid('Second question?'))
    await act(async () => {
      second.resolve(['New one.', 'New two.', 'New three.', 'New four.'])
    })
    await act(async () => {
      first.resolve(['Old one.', 'Old two.', 'Old three.', 'Old four.'])
    })
    expect(result.current.suggestions.map((s) => s.text)).toEqual(['New one.', 'New two.', 'New three.', 'New four.'])
  })

  it('ignores an answer that arrives after the speaker has chosen a reply', async () => {
    const pending = deferred<string[] | null>()
    mocks.fetchAiReplies.mockReturnValue(pending.promise)
    const { result } = renderHook(() => useConversation(cloud, speaker))
    act(() => result.current.partnerSaid('Tea?'))
    act(() => result.current.say('Yes, please.'))
    await act(async () => {
      pending.resolve(['Late.', 'Late.', 'Late.', 'Late.'])
    })
    expect(result.current.suggestions.some((s) => s.text === 'Late.')).toBe(false)
    expect(result.current.thinking).toBe(false)
  })
})

describe('new replies wait for the selection ring (R9.2)', () => {
  it('holds smart replies while the progress ring is above zero, then applies them', async () => {
    const pending = deferred<string[] | null>()
    mocks.fetchAiReplies.mockReturnValue(pending.promise)
    const { result } = renderHook(() => useConversation(cloud, speaker))
    act(() => result.current.partnerSaid('Tea?'))
    const before = result.current.suggestions
    progress(0.4)
    await act(async () => {
      pending.resolve(['A.', 'B.', 'C.', 'D.'])
    })
    expect(result.current.suggestions).toBe(before)
    progress(0.8)
    expect(result.current.suggestions).toBe(before)
    progress(0)
    expect(result.current.suggestions.map((s) => s.text)).toEqual(['A.', 'B.', 'C.', 'D.'])
  })

  it('holds the offline replies for a new question too', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    const before = result.current.suggestions
    progress(0.5)
    act(() => result.current.partnerSaid('Are you in pain?'))
    expect(result.current.suggestions).toBe(before)
    progress(0)
    expect(result.current.suggestions).not.toBe(before)
  })

  it('applies the replies at once when no selection is building', async () => {
    mocks.fetchAiReplies.mockResolvedValue(['A.', 'B.', 'C.', 'D.'])
    const { result } = renderHook(() => useConversation(cloud, speaker))
    await act(async () => result.current.partnerSaid('Tea?'))
    expect(result.current.suggestions[0]?.text).toBe('A.')
  })

  it('shows the general replies at once after a choice, even if a ring is showing', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.partnerSaid('Are you in pain?'))
    progress(0.2)
    act(() => result.current.say('Yes.'))
    expect(result.current.heard).toBe('')
    expect(result.current.suggestions).toHaveLength(4)
  })

  it('drops held replies that belong to a question that has been answered', async () => {
    const pending = deferred<string[] | null>()
    mocks.fetchAiReplies.mockReturnValue(pending.promise)
    const { result } = renderHook(() => useConversation(cloud, speaker))
    act(() => result.current.partnerSaid('Tea?'))
    progress(0.5)
    await act(async () => {
      pending.resolve(['Held.', 'Held.', 'Held.', 'Held.'])
    })
    act(() => result.current.say('Yes.'))
    progress(0)
    expect(result.current.suggestions.some((s) => s.text === 'Held.')).toBe(false)
  })
})

describe('speaking (R13.1 to R13.3)', () => {
  it('is speaking while the sentence is spoken, and shows it', async () => {
    const done = deferred<SpeakResult>()
    mocks.speak.mockReturnValue(done.promise)
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.say('I would like some tea.'))
    expect(result.current.speaking).toBe(true)
    expect(result.current.spokenText).toBe('I would like some tea.')
    expect(result.current.speakFailed).toBe(false)
    await act(async () => done.resolve('spoken'))
    expect(result.current.speaking).toBe(false)
    expect(result.current.spokenText).toBe('')
  })

  it('marks a failure and keeps the sentence for 8 seconds when speech is not available', async () => {
    vi.useFakeTimers()
    mocks.speak.mockResolvedValue('unsupported' satisfies SpeakResult)
    const { result } = renderHook(() => useConversation(offline, speaker))
    await act(async () => result.current.say('Please help me sit up.'))
    expect(result.current.speakFailed).toBe(true)
    expect(result.current.speaking).toBe(false)
    expect(result.current.spokenText).toBe('Please help me sit up.')
    expect(SPEAK_FAILED_MS).toBe(8000)
    act(() => {
      vi.advanceTimersByTime(7999)
    })
    expect(result.current.spokenText).toBe('Please help me sit up.')
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current.spokenText).toBe('')
    expect(result.current.speakFailed).toBe(false)
  })

  it('marks a failure when the speech engine fails', async () => {
    mocks.speak.mockResolvedValue('failed' satisfies SpeakResult)
    const { result } = renderHook(() => useConversation(offline, speaker))
    await act(async () => result.current.say('Hello.'))
    expect(result.current.speakFailed).toBe(true)
  })

  it('does not call it a failure when speech is cut off on purpose', async () => {
    mocks.speak.mockResolvedValue('cancelled' satisfies SpeakResult)
    const { result } = renderHook(() => useConversation(offline, speaker))
    await act(async () => result.current.say('Hello.'))
    expect(result.current.speakFailed).toBe(false)
    expect(result.current.speaking).toBe(false)
  })

  it('stop cuts off the speech and clears the sentence', async () => {
    const done = deferred<SpeakResult>()
    mocks.speak.mockReturnValue(done.promise)
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.say('A long sentence.'))
    expect(result.current.speaking).toBe(true)
    act(() => result.current.stop())
    expect(mocks.stopSpeaking).toHaveBeenCalledTimes(1)
    expect(result.current.speaking).toBe(false)
    expect(result.current.spokenText).toBe('')
    // The speech engine reports the cut off afterwards. It must not bring the sentence back.
    await act(async () => done.resolve('cancelled'))
    expect(result.current.spokenText).toBe('')
  })

  it('a newer sentence takes over from an older one', async () => {
    const first = deferred<SpeakResult>()
    const second = deferred<SpeakResult>()
    mocks.speak.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.say('First.'))
    act(() => result.current.say('Second.'))
    await act(async () => first.resolve('cancelled'))
    expect(result.current.spokenText).toBe('Second.')
    expect(result.current.speaking).toBe(true)
  })

  it('say again speaks the last thing the speaker said', async () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    await act(async () => result.current.say('Good morning.'))
    mocks.speak.mockClear()
    await act(async () => result.current.repeatLast())
    expect(mocks.speak).toHaveBeenCalledTimes(1)
    expect(mocks.speak.mock.calls[0]?.[0]).toBe('Good morning.')
  })

  it('say again does nothing before the speaker has said anything', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.repeatLast())
    expect(mocks.speak).not.toHaveBeenCalled()
  })

  it('passes the language, voice and rate to the speech engine', () => {
    const { result } = renderHook(() => useConversation({ ...offline, language: 'hi', voiceURI: 'v1', speechRate: 1.1 }, speaker))
    act(() => result.current.say('नमस्ते'))
    expect(mocks.speak).toHaveBeenCalledWith('नमस्ते', { language: 'hi', voiceURI: 'v1', rate: 1.1 })
  })
})

describe('history', () => {
  it('records both sides in order', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.partnerSaid('How are you?'))
    act(() => result.current.say('I am well.'))
    expect(result.current.history).toEqual([
      { who: 'partner', text: 'How are you?' },
      { who: 'speaker', text: 'I am well.' },
    ])
  })

  it('keeps only the last 30 turns', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    for (let i = 0; i < 40; i += 1) act(() => result.current.say(`Line ${i}`))
    expect(result.current.history).toHaveLength(30)
    expect(result.current.history.at(-1)?.text).toBe('Line 39')
  })

  it('ignores empty speech', () => {
    const { result } = renderHook(() => useConversation(offline, speaker))
    act(() => result.current.partnerSaid('   '))
    act(() => result.current.say('  '))
    expect(result.current.history).toEqual([])
    expect(mocks.speak).not.toHaveBeenCalled()
  })
})
