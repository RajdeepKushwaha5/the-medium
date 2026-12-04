import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { profileStore } from '@/profile/profileStore.ts'
import { DEFAULT_DEVICE_SETTINGS } from '@/profile/settingsSchema.ts'
import { SettingsPanel, SETTINGS_LINE, STORAGE_BLOCKED_TEXT, speedWords } from './SettingsPanel.tsx'
const mocks = vi.hoisted(() => ({ mode: 'saved' as string }))
vi.mock('@/profile/useProfile.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/profile/useProfile.ts')>()),
  useProfileStorageMode: () => mocks.mode,
}))
const voice = (name: string, lang: string) => ({ name, lang, voiceURI: `uri-${name}`, localService: true, default: false }) as SpeechSynthesisVoice
const VOICES = [voice('Asha', 'en-IN'), voice('Ravi', 'en-GB'), voice('Kavya', 'hi-IN')]
vi.mock('@/voice/speak.ts', () => ({
  isSpeechSupported: () => true,
  listVoices: () => VOICES,
  speak: vi.fn(() => Promise.resolve('spoken')),
}))
const settings = () => profileStore.get().settings
function panel(extra: Partial<{ onClose: () => void; onRecalibrate: (() => void) | null; onExit: () => void }> = {}): void {
  render(<SettingsPanel open onClose={extra.onClose ?? vi.fn()} onRecalibrate={extra.onRecalibrate ?? null} onExit={extra.onExit ?? vi.fn()} />)
}
beforeEach(() => {
  Object.defineProperty(window, 'speechSynthesis', { value: { addEventListener: vi.fn(), removeEventListener: vi.fn(), getVoices: () => VOICES }, configurable: true })
  mocks.mode = 'saved'
  profileStore.update({ name: '', people: [], likes: [], usualPhrases: [], settings: { ...DEFAULT_DEVICE_SETTINGS }, language: 'en' })
})
describe('SettingsPanel layout (R16.1, R16.2)', () => {
  it('is a labelled modal dialog with the title, the caregiver line and a Done button', () => {
    panel()
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByText(SETTINGS_LINE)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
  })
  it('has the six sections and Leave in order', () => {
    panel()
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual(['How to choose', 'Voice', 'Listening and replies', 'Emergency signal', 'About the speaker', 'Camera and tracking', 'Leave'])
  })
  it('puts the scroll in the body, which can be reached with the keyboard', () => {
    panel()
    expect(document.querySelector('.settings-body')?.getAttribute('tabindex')).toBe('0')
  })
  it('shows Calibrate again only when the camera is the source', () => {
    panel()
    expect(screen.queryByRole('button', { name: 'Calibrate again' })).toBeNull()
  })
  it('calls onRecalibrate and onExit', () => {
    const onRecalibrate = vi.fn()
    const onExit = vi.fn()
    panel({ onRecalibrate, onExit })
    fireEvent.click(screen.getByRole('button', { name: 'Calibrate again' }))
    fireEvent.click(screen.getByRole('button', { name: 'Stop the camera and go back to the start' }))
    expect(onRecalibrate).toHaveBeenCalledTimes(1)
    expect(onExit).toHaveBeenCalledTimes(1)
  })
  it('renders nothing while closed', () => {
    render(<SettingsPanel open={false} onClose={vi.fn()} onRecalibrate={null} onExit={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
describe('every setting writes to the profile (R16, R24)', () => {
  it('how to choose', () => {
    panel()
    fireEvent.click(screen.getByRole('radio', { name: /Long blink/ }))
    expect(settings().mode).toBe('longBlink')
    const before = settings().dwellMs
    fireEvent.click(screen.getByRole('button', { name: 'More: Dwell time' }))
    expect(settings().dwellMs).toBe(before + 100)
    const scanBefore = settings().scanMs
    fireEvent.click(screen.getByRole('button', { name: 'Less: Scanning speed' }))
    expect(settings().scanMs).toBe(scanBefore - 100)
    const chime = settings().chime
    fireEvent.click(screen.getByRole('switch', { name: /Soft chime/ }))
    expect(settings().chime).toBe(!chime)
  })
  it('offers English, Hindi and Bengali today, by their pack display names', () => {
    panel()
    const group = screen.getByRole('radiogroup', { name: 'Language' })
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual(['EnglishSelected', 'हिन्दी', 'বাংলা'])
  })

  it('voice speed and the language cards', () => {
    panel()
    const rate = settings().speechRate
    fireEvent.click(screen.getByRole('button', { name: 'More: Speaking speed' }))
    expect(settings().speechRate).toBeCloseTo(rate + 0.05, 5)
    fireEvent.click(screen.getByRole('radio', { name: 'हिन्दी' }))
    expect(profileStore.get().language).toBe('hi')
    expect(settings().voiceURI).toBeNull()
  })
  it('listening, smart replies, emergency signal and the debug switch', () => {
    panel()
    const listening = settings().listening
    fireEvent.click(screen.getByRole('switch', { name: /Listen to the conversation/ }))
    expect(settings().listening).toBe(!listening)
    const cloud = settings().cloudSuggestions
    fireEvent.click(screen.getByRole('switch', { name: /Smart replies/ }))
    expect(settings().cloudSuggestions).toBe(!cloud)
    fireEvent.click(screen.getByRole('radio', { name: /Eyes closed/ }))
    expect(settings().emergencyTrigger).toBe('eyesClosed')
    expect(settings().debug).toBe(false)
    fireEvent.click(screen.getByRole('switch', { name: /Show tracking numbers/ }))
    expect(settings().debug).toBe(true)
    fireEvent.click(screen.getByRole('switch', { name: /Show tracking numbers/ }))
    expect(settings().debug).toBe(false)
  })
  it('text fields commit what is typed', () => {
    panel()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ravi' } })
    expect(profileStore.get().name).toBe('Ravi')
    for (const label of ['Name', 'People in their life', 'Things they love', /Things they often say/]) {
      expect(screen.getByLabelText(label).className).toContain('ctl-field')
    }
  })
})
describe('the voice list follows the language (R16.3)', () => {
  it('lists the English voices, then the Hindi ones after the language card is chosen', () => {
    panel()
    const picker = (): HTMLElement => screen.getByRole('group', { name: 'Voice' })
    const name = (): string => picker().querySelector('[data-picker-name]')?.textContent ?? ''
    const walk = (): string[] => {
      const seen: string[] = []
      for (let i = 0; i < 3; i += 1) {
        seen.push(name())
        fireEvent.click(within(picker()).getByRole('button', { name: 'Next' }))
      }
      return seen
    }
    expect(walk()).toEqual(['Best available', 'Asha', 'Ravi'])
    fireEvent.click(screen.getByRole('radio', { name: 'हिन्दी' }))
    expect(walk()).toEqual(['Best available', 'Kavya', 'Best available'])
  })
  it('stores the chosen voice', () => {
    panel()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(settings().voiceURI).toBe('uri-Asha')
  })
})
describe('speedWords (R16.4)', () => {
  it('says Slow, Normal or Fast with the number', () => {
    expect(speedWords(0.7)).toBe('Slow 0.70x')
    expect(speedWords(1)).toBe('Normal 1.00x')
    expect(speedWords(1.3)).toBe('Fast 1.30x')
  })
})
describe('storage blocked (R16.8)', () => {
  it('shows the notice when the profile is only in memory', () => {
    mocks.mode = 'memory'
    panel()
    expect(screen.getByRole('status').textContent).toBe(STORAGE_BLOCKED_TEXT)
  })
  it('shows no notice when it is saved', () => {
    panel()
    expect(document.querySelector('[data-storage-notice]')).toBeNull()
  })
})
describe('focus (R16.1)', () => {
  function Harness() {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Settings tile
        </button>
        <SettingsPanel open={open} onClose={() => setOpen(false)} onRecalibrate={null} onExit={vi.fn()} />
      </>
    )
  }
  it('puts focus in the dialog, traps Tab, closes on Escape and gives focus back to the opener', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Settings tile' })
    opener.focus()
    await user.click(opener)
    const dialog = screen.getByRole('dialog')
    expect(dialog.contains(document.activeElement)).toBe(true)
    // From the last control, Tab wraps to the first one inside the dialog; from the first, Shift+Tab wraps to the last.
    const items = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input, textarea, [tabindex="0"]')].filter((el) => el.getAttribute('tabindex') !== '-1')
    const first = items[0]
    const last = items[items.length - 1]
    last?.focus()
    await user.tab()
    expect(document.activeElement).toBe(first)
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(last)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  })
})
