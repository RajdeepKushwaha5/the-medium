import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { profileStore } from '@/profile/profileStore.ts'
import { DEFAULT_DEVICE_SETTINGS, type Settings, type SpeakerData } from '@/profile/settingsSchema.ts'
import { useConversation } from './useConversation.ts'

vi.mock('@/voice/speak.ts', () => ({ speak: vi.fn(() => Promise.resolve('spoken')), stopSpeaking: vi.fn() }))
vi.mock('@/suggest/modelClient.ts', () => ({ fetchAiReplies: vi.fn(() => Promise.resolve(null)) }))

const settings: Settings = { ...DEFAULT_DEVICE_SETTINGS, language: 'en', cloudSuggestions: false }
const speaker: SpeakerData = { name: 'Ravi', language: 'en', people: [], likes: [], usualPhrases: [] }

beforeEach(() => {
  profileStore.update({ usage: {} })
})

describe('phrase use counts live in the profile (R24.2)', () => {
  it('counts a chosen bank phrase in the profile', () => {
    const { result } = renderHook(() => useConversation(settings, speaker))
    act(() => result.current.say('I need water.', 'water'))
    act(() => result.current.say('I need water.', 'water'))
    act(() => result.current.say('I am in pain.', 'pain'))
    expect(profileStore.get().usage).toEqual({ water: 2, pain: 1 })
  })

  it('does not count an AI suggestion', () => {
    const { result } = renderHook(() => useConversation(settings, speaker))
    act(() => result.current.say('Something the model wrote.', 'ai-3-0'))
    expect(profileStore.get().usage).toEqual({})
  })

  it('does not count a spelled message with no suggestion id', () => {
    const { result } = renderHook(() => useConversation(settings, speaker))
    act(() => result.current.say('hello'))
    expect(profileStore.get().usage).toEqual({})
  })

  it('starts from the counts already in the profile', () => {
    profileStore.update({ usage: { water: 7 } })
    const { result } = renderHook(() => useConversation(settings, speaker))
    act(() => result.current.say('I need water.', 'water'))
    expect(profileStore.get().usage).toEqual({ water: 8 })
  })

  it('does not write the counts to browser storage itself', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    const { result } = renderHook(() => useConversation(settings, speaker))
    act(() => result.current.say('I need water.', 'water'))
    expect(set.mock.calls.filter(([key]) => /usage/i.test(String(key)))).toEqual([])
    set.mockRestore()
  })

  it('uses the speaker phrases from the profile list as personal replies', () => {
    const withPhrases: SpeakerData = { ...speaker, usualPhrases: ['Put the cricket on!'] }
    const { result } = renderHook(() => useConversation(settings, withPhrases))
    act(() => result.current.partnerSaid('Shall we watch the cricket?'))
    expect(result.current.suggestions.map((s) => s.text)).toContain('Put the cricket on!')
  })
})
