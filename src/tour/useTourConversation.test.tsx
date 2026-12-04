import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TOUR_SCRIPT } from './script.ts'
import { useTourConversation } from './useTourConversation.ts'

const speech = vi.hoisted(() => ({ speak: vi.fn(() => Promise.resolve('spoken')), stopSpeaking: vi.fn() }))
vi.mock('@/voice/speak.ts', () => speech)
const speakMock = speech.speak

beforeEach(() => {
  speakMock.mockClear()
})

describe('useTourConversation', () => {
  it('asks the first question on mount, spoken with the given partner voice', async () => {
    const { result } = renderHook(() => useTourConversation('en', 'partner-voice'))
    expect(result.current.heard).toBe(TOUR_SCRIPT[0]?.question)
    expect(result.current.history).toEqual([{ who: 'partner', text: TOUR_SCRIPT[0]?.question }])
    await waitFor(() => expect(speakMock).toHaveBeenCalledWith(TOUR_SCRIPT[0]?.question, { language: 'en', voiceURI: 'partner-voice', rate: 1 }))
  })

  it('shows exactly the four recorded replies for the question, labelled as bank source', () => {
    const { result } = renderHook(() => useTourConversation('en', null))
    expect(result.current.suggestions).toHaveLength(4)
    expect(result.current.suggestions.map((s) => s.text)).toEqual([...(TOUR_SCRIPT[0]?.replies ?? [])])
    expect(result.current.suggestions.every((s) => s.source === 'bank')).toBe(true)
  })

  it('choosing a reply speaks it, adds it to history, and moves to the next question', async () => {
    const { result } = renderHook(() => useTourConversation('en', null))
    act(() => {
      result.current.say(TOUR_SCRIPT[0]?.replies[0] ?? '')
    })
    // The reply joins history right where it was chosen, and the next question's own entry
    // follows it (the board already shows the next question by the time this flush settles).
    const speakerTurnIndex = result.current.history.findIndex((t) => t.who === 'speaker')
    expect(result.current.history[speakerTurnIndex]).toEqual({ who: 'speaker', text: TOUR_SCRIPT[0]?.replies[0] })
    await waitFor(() => expect(result.current.heard).toBe(TOUR_SCRIPT[1]?.question))
    expect(result.current.answered).toBe(1)
  })

  it('reports done after the last exchange is answered, with no more questions or replies', () => {
    const { result } = renderHook(() => useTourConversation('en', null))
    for (const exchange of TOUR_SCRIPT) {
      act(() => {
        result.current.say(exchange.replies[0] ?? '')
      })
    }
    expect(result.current.done).toBe(true)
    expect(result.current.answered).toBe(TOUR_SCRIPT.length)
    expect(result.current.suggestions).toEqual([])
    expect(result.current.heard).toBe('')
  })

  it('say() does nothing once the tour is done', () => {
    const { result } = renderHook(() => useTourConversation('en', null))
    for (const exchange of TOUR_SCRIPT) {
      act(() => {
        result.current.say(exchange.replies[0] ?? '')
      })
    }
    const historyBefore = result.current.history
    act(() => {
      result.current.say('one more thing')
    })
    expect(result.current.history).toEqual(historyBefore)
  })

  it('stop() clears the speaking state', () => {
    const { result } = renderHook(() => useTourConversation('en', null))
    act(() => {
      result.current.say(TOUR_SCRIPT[0]?.replies[0] ?? '')
    })
    expect(result.current.speaking).toBe(true)
    act(() => {
      result.current.stop()
    })
    expect(result.current.speaking).toBe(false)
  })
})
