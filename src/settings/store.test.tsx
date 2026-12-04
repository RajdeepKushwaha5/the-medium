import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { profileStore } from '@/profile/profileStore.ts'
import { DEFAULT_DEVICE_SETTINGS } from '@/profile/settingsSchema.ts'
import { settingsStore, updateSettings, updateSpeaker, useSettings, useSpeaker } from './store.ts'

beforeEach(() => {
  profileStore.update({
    name: '',
    language: 'en',
    people: [],
    likes: [],
    usualPhrases: [],
    usage: {},
    settings: { ...DEFAULT_DEVICE_SETTINGS },
  })
})

describe('settings go through the profile (R24.2)', () => {
  it('updateSettings writes the profile and notifies subscribers', () => {
    const listener = vi.fn()
    const stop = profileStore.subscribe(listener)
    updateSettings({ debug: true, chime: false })
    stop()
    expect(profileStore.get().settings).toMatchObject({ debug: true, chime: false })
    expect(listener).toHaveBeenCalled()
    expect(settingsStore.get().debug).toBe(true)
  })

  it('keeps the language on the profile, once', () => {
    updateSettings({ language: 'hi' })
    expect(profileStore.get().language).toBe('hi')
    expect('language' in profileStore.get().settings).toBe(false)
    expect(settingsStore.get().language).toBe('hi')
  })

  it('clamps and validates what it is given, as the old store did', () => {
    updateSettings({ dwellMs: 1 })
    expect(profileStore.get().settings.dwellMs).toBe(500)
    updateSettings({ scanMs: 999999 })
    expect(profileStore.get().settings.scanMs).toBe(4000)
    updateSettings({ mode: 'nonsense' as never })
    expect(profileStore.get().settings.mode).toBe('dwell')
  })

  it('settingsStore.set is the same as updateSettings', () => {
    settingsStore.set({ listening: false })
    expect(profileStore.get().settings.listening).toBe(false)
  })

  it('does not change other settings when one changes', () => {
    updateSettings({ mode: 'glance', dwellMs: 2000 })
    updateSettings({ debug: true })
    expect(profileStore.get().settings).toMatchObject({ mode: 'glance', dwellMs: 2000, debug: true })
  })
})

describe('useSettings and useSpeaker', () => {
  it('returns the settings with the language', () => {
    const { result } = renderHook(() => useSettings())
    expect(result.current).toMatchObject({ mode: 'dwell', language: 'en' })
    act(() => updateSettings({ language: 'hi', mode: 'switch' }))
    expect(result.current).toMatchObject({ mode: 'switch', language: 'hi' })
  })

  it('keeps the same object while unrelated parts of the profile change', () => {
    const { result } = renderHook(() => useSettings())
    const before = result.current
    act(() => profileStore.update({ usage: { pain: 4 } }))
    expect(result.current).toBe(before)
  })

  it('returns the speaker details from the profile and keeps them stable', () => {
    const { result } = renderHook(() => useSpeaker())
    const before = result.current
    act(() => profileStore.update({ usage: { pain: 1 } }))
    expect(result.current).toBe(before)
    act(() => updateSpeaker({ name: 'Ravi', people: ['Asha (daughter)'], likes: ['cricket'], usualPhrases: ['Hello'] }))
    expect(result.current).toEqual({ name: 'Ravi', language: 'en', people: ['Asha (daughter)'], likes: ['cricket'], usualPhrases: ['Hello'] })
  })
})

describe('updateSpeaker', () => {
  it('trims lists and drops empty items', () => {
    updateSpeaker({ people: ['  Asha ', '', '  '], usualPhrases: ['a', ' ', 'b'] })
    expect(profileStore.get().people).toEqual(['Asha'])
    expect(profileStore.get().usualPhrases).toEqual(['a', 'b'])
  })

  it('cuts a very long name at 60 characters', () => {
    updateSpeaker({ name: 'n'.repeat(100) })
    expect(profileStore.get().name).toHaveLength(60)
  })

  it('changes only the fields it is given', () => {
    updateSpeaker({ name: 'Ravi', likes: ['tea'] })
    updateSpeaker({ name: 'Ravi K' })
    expect(profileStore.get()).toMatchObject({ name: 'Ravi K', likes: ['tea'] })
  })
})
