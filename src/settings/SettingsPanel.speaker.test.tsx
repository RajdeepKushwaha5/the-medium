import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { profileStore } from '@/profile/profileStore.ts'
import { DEFAULT_DEVICE_SETTINGS } from '@/profile/settingsSchema.ts'
import { SettingsPanel } from './SettingsPanel.tsx'

/** The speaker fields save to the profile, and a trailing comma is not eaten while typing (R24, task 12). */
function panel(): void {
  render(<SettingsPanel open onClose={() => undefined} onRecalibrate={null} onExit={() => undefined} />)
}

beforeEach(() => {
  vi.useFakeTimers()
  profileStore.update({ name: '', people: [], likes: [], usualPhrases: [], settings: { ...DEFAULT_DEVICE_SETTINGS }, language: 'en' })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('SettingsPanel speaker fields', () => {
  it('shows what the profile holds', () => {
    profileStore.update({ name: 'Ravi', people: ['Asha (daughter)', 'Dr Mehta'], likes: ['cricket'], usualPhrases: ['Hello', 'Bye'] })
    panel()
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Ravi')
    expect((screen.getByLabelText('People in their life') as HTMLInputElement).value).toBe('Asha (daughter), Dr Mehta')
    expect((screen.getByLabelText('Things they love') as HTMLInputElement).value).toBe('cricket')
    expect((screen.getByLabelText(/Things they often say/) as HTMLTextAreaElement).value).toBe('Hello\nBye')
  })

  it('saves the name to the profile as it is typed', () => {
    panel()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ravi' } })
    expect(profileStore.get().name).toBe('Ravi')
  })

  it('keeps "Asha (daughter)," in the field and saves ["Asha (daughter)"]', () => {
    panel()
    const field = screen.getByLabelText('People in their life') as HTMLInputElement
    fireEvent.change(field, { target: { value: 'Asha (daughter),' } })
    expect(field.value).toBe('Asha (daughter),')
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(profileStore.get().people).toEqual(['Asha (daughter)'])
    expect(field.value).toBe('Asha (daughter),')
  })

  it('saves phrases one per line', () => {
    panel()
    const field = screen.getByLabelText(/Things they often say/) as HTMLTextAreaElement
    fireEvent.change(field, { target: { value: 'Put the cricket on!\nWhere is Asha?\n' } })
    expect(field.value).toBe('Put the cricket on!\nWhere is Asha?\n')
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(profileStore.get().usualPhrases).toEqual(['Put the cricket on!', 'Where is Asha?'])
  })

  it('saves on blur at once', () => {
    panel()
    const field = screen.getByLabelText('Things they love') as HTMLInputElement
    fireEvent.change(field, { target: { value: 'cricket, masala chai,' } })
    fireEvent.blur(field)
    expect(profileStore.get().likes).toEqual(['cricket', 'masala chai'])
    expect(field.value).toBe('cricket, masala chai')
  })
})
