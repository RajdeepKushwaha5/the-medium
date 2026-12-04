import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS } from '@/profile/settingsSchema.ts'
import { fakeEngine, resetFakeEngine, setEngineSnapshot } from '@/test/fakeEngine.ts'
import { EmergencyOverlay, HELP_SENTENCE, HELP_WORDS, REPEAT_HELP_MS, STOP_LABEL } from './EmergencyOverlay.tsx'
vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)
const voice = vi.hoisted(() => ({ speak: vi.fn(() => Promise.resolve('spoken')), stopSpeaking: vi.fn() }))
vi.mock('@/voice/speak.ts', () => voice)
const en = { ...DEFAULT_SETTINGS, language: 'en' as const }
const hi = { ...DEFAULT_SETTINGS, language: 'hi' as const }
beforeEach(() => {
  vi.useFakeTimers()
  resetFakeEngine()
  voice.speak.mockClear()
  voice.stopSpeaking.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
})
const open = (): void => act(() => setEngineSnapshot({ emergency: true }))
describe('EmergencyOverlay (R17)', () => {
  it('renders nothing when there is no emergency', () => {
    render(<EmergencyOverlay settings={en} />)
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
  it('covers the screen with HELP NEEDED, the sentence and the stop button', () => {
    render(<EmergencyOverlay settings={en} />)
    open()
    const dialog = screen.getByRole('alertdialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('heading', { name: 'HELP NEEDED' })).toBeTruthy()
    expect(screen.getByText(HELP_SENTENCE)).toBeTruthy()
    expect(screen.getByRole('button', { name: STOP_LABEL })).toBeTruthy()
    expect(dialog.className).toContain('alarm-bg')
  })
  it('writes the call for help in English', () => {
    render(<EmergencyOverlay settings={en} />)
    open()
    expect(screen.getByText(HELP_WORDS.en)).toBeTruthy()
  })
  it('writes the call for help in Hindi, marked as Hindi', () => {
    render(<EmergencyOverlay settings={hi} />)
    open()
    const line = screen.getByText(HELP_WORDS.hi)
    expect(line.getAttribute('lang')).toBe('hi')
  })
  it('shows the Hindi alert title and instruction in Hindi, not English (closes review-three-chairs E-01)', () => {
    render(<EmergencyOverlay settings={hi} />)
    open()
    const heading = screen.getByRole('heading')
    expect(heading.textContent).not.toBe('HELP NEEDED')
    expect(/[\u0900-\u097F]/.test(heading.textContent ?? '')).toBe(true)
    expect(screen.queryByText(HELP_SENTENCE)).toBeNull()
    const instruction = document.getElementById('sos-text')
    expect(instruction?.getAttribute('lang')).toBe('hi')
    expect(/[\u0900-\u097F]/.test(instruction?.textContent ?? '')).toBe(true)
  })
  it('speaks at once and every 6 seconds, in the chosen language', () => {
    render(<EmergencyOverlay settings={hi} />)
    open()
    expect(voice.speak).toHaveBeenCalledTimes(1)
    expect(voice.speak).toHaveBeenLastCalledWith(HELP_WORDS.hi, expect.objectContaining({ language: 'hi' }))
    act(() => {
      vi.advanceTimersByTime(REPEAT_HELP_MS - 1)
    })
    expect(voice.speak).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(voice.speak).toHaveBeenCalledTimes(2)
    act(() => {
      vi.advanceTimersByTime(REPEAT_HELP_MS)
    })
    expect(voice.speak).toHaveBeenCalledTimes(3)
  })
  it('stops speaking when the alert is cleared, and speaks no more', () => {
    render(<EmergencyOverlay settings={en} />)
    open()
    act(() => setEngineSnapshot({ emergency: false }))
    expect(voice.stopSpeaking).toHaveBeenCalled()
    voice.speak.mockClear()
    act(() => {
      vi.advanceTimersByTime(REPEAT_HELP_MS * 3)
    })
    expect(voice.speak).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
  it('does not use the network to speak or to show itself', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<EmergencyOverlay settings={en} />)
    open()
    act(() => {
      vi.advanceTimersByTime(REPEAT_HELP_MS * 2)
    })
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})
describe('the stop button (R17.4, R17.5)', () => {
  it('takes focus when the alert opens', () => {
    render(<EmergencyOverlay settings={en} />)
    open()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: STOP_LABEL }))
  })
  it('clears the emergency with one click', () => {
    render(<EmergencyOverlay settings={en} />)
    open()
    fireEvent.click(screen.getByRole('button', { name: STOP_LABEL }))
    expect(fakeEngine.clearEmergency).toHaveBeenCalledTimes(1)
  })
  it('clears it with one press of Enter or of Space on the button', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    render(<EmergencyOverlay settings={en} />)
    open()
    await user.keyboard('{Enter}')
    expect(fakeEngine.clearEmergency).toHaveBeenCalledTimes(1)
    await user.keyboard(' ')
    expect(fakeEngine.clearEmergency).toHaveBeenCalledTimes(2)
  })
  it('is 160 px tall and 600 px wide by its class', () => {
    render(<EmergencyOverlay settings={en} />)
    open()
    expect(screen.getByRole('button', { name: STOP_LABEL }).className).toContain('alert-stop')
  })
  it('cannot be reached by the head pointer: no data-tile-id anywhere in the alert', () => {
    render(<EmergencyOverlay settings={en} />)
    open()
    expect(document.querySelector('[data-emergency] [data-tile-id]')).toBeNull()
    expect(screen.getByRole('button', { name: STOP_LABEL }).hasAttribute('data-tile-id')).toBe(false)
  })
  it('keeps Tab inside the alert', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    render(
      <>
        <button type="button">Behind</button>
        <EmergencyOverlay settings={en} />
      </>,
    )
    open()
    for (let i = 0; i < 4; i += 1) {
      await user.tab()
      expect(screen.getByRole('alertdialog').contains(document.activeElement)).toBe(true)
    }
  })
  it('is not closed by Escape (a stray key must not clear it)', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    render(<EmergencyOverlay settings={en} />)
    open()
    await user.keyboard('{Escape}')
    expect(fakeEngine.clearEmergency).not.toHaveBeenCalled()
  })
})
