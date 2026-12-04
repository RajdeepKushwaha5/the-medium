import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeEngine, resetFakeEngine } from '@/test/fakeEngine.ts'
import { sourceFiles } from '@/test/sourceFiles.ts'
import { TOUR_SCRIPT, RECORDED_LABEL } from './script.ts'
import { Tour } from './Tour.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

const speech = vi.hoisted(() => ({ speak: vi.fn(() => Promise.resolve('spoken')), stopSpeaking: vi.fn(), listVoices: vi.fn(() => [] as SpeechSynthesisVoice[]) }))
vi.mock('@/voice/speak.ts', () => speech)

beforeEach(() => {
  resetFakeEngine()
  speech.speak.mockClear()
  speech.listVoices.mockReturnValue([])
})

const choose = (text: string): void => {
  const page = document.querySelector('[data-page="replies"]') as HTMLElement
  const reply = within(page).getByText(text).closest('button') as HTMLElement
  fireEvent.click(reply)
}

describe('the 60 second tour', () => {
  it('starts the mouse path on the real input engine, no camera', () => {
    render(<Tour onStartWithCamera={() => {}} onExit={() => {}} />)
    expect(fakeEngine.startMouse).toHaveBeenCalledTimes(1)
  })

  it('shows the first question and its four recorded replies, labelled as recorded', () => {
    render(<Tour onStartWithCamera={() => {}} onExit={() => {}} />)
    expect(document.querySelector('[data-strip-text]')?.textContent).toBe(TOUR_SCRIPT[0]?.question)
    for (const reply of TOUR_SCRIPT[0]?.replies ?? []) expect(screen.getByText(reply)).toBeTruthy()
    expect(screen.getByText(RECORDED_LABEL)).toBeTruthy()
  })

  const stripText = (): string => document.querySelector('[data-strip-text]')?.textContent ?? ''

  it('runs all three exchanges in order, then shows the end card', async () => {
    render(<Tour onStartWithCamera={() => {}} onExit={() => {}} />)
    for (const exchange of TOUR_SCRIPT) {
      await waitFor(() => expect(stripText()).toBe(exchange.question))
      act(() => {
        choose(exchange.replies[0] ?? '')
      })
    }
    await waitFor(() => expect(document.querySelector('[data-tour-end]')).not.toBeNull())
  })

  it('the end card says what was real and what was recorded, and offers the camera and the emergency preview', async () => {
    render(<Tour onStartWithCamera={() => {}} onExit={() => {}} />)
    for (const exchange of TOUR_SCRIPT) {
      await waitFor(() => expect(stripText()).toBe(exchange.question))
      act(() => {
        choose(exchange.replies[0] ?? '')
      })
    }
    await waitFor(() => expect(document.querySelector('[data-tour-end]')).not.toBeNull())
    expect(screen.getByRole('heading', { name: 'What was real' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'What was recorded' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start with your camera' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'See the emergency alert' })).toBeTruthy()
  })

  it('See the emergency alert shows a muted, Tour labelled preview that never arms the real engine, and closes in one press', async () => {
    render(<Tour onStartWithCamera={() => {}} onExit={() => {}} />)
    for (const exchange of TOUR_SCRIPT) {
      await waitFor(() => expect(document.querySelector('[data-strip-text]')?.textContent).toBe(exchange.question))
      act(() => {
        choose(exchange.replies[0] ?? '')
      })
    }
    await waitFor(() => expect(document.querySelector('[data-tour-end]')).not.toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'See the emergency alert' }))
    expect(document.querySelector('[data-tour-emergency]')).not.toBeNull()
    expect(screen.getByText(/the alarm sound is muted/i)).toBeTruthy()
    expect(fakeEngine.triggerEmergency).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close this preview' }))
    expect(document.querySelector('[data-tour-emergency]')).toBeNull()
  })

  it('Exit tour calls onExit', () => {
    const onExit = vi.fn()
    render(<Tour onStartWithCamera={() => {}} onExit={onExit} />)
    fireEvent.click(screen.getByRole('button', { name: 'Exit tour' }))
    expect(onExit).toHaveBeenCalledTimes(1)
  })

  it('stops the engine on unmount', () => {
    const { unmount } = render(<Tour onStartWithCamera={() => {}} onExit={() => {}} />)
    unmount()
    expect(fakeEngine.stop).toHaveBeenCalledTimes(1)
  })

  it('never imports anything from src/profile or src/settings (storage boundary)', () => {
    const tourFiles = sourceFiles(['src/tour'])
    expect(tourFiles.length).toBeGreaterThan(0)
    for (const file of tourFiles) {
      expect(file.code).not.toMatch(/from ['"]@\/profile\//)
      expect(file.code).not.toMatch(/from ['"]@\/settings\//)
      expect(file.code).not.toMatch(/\blocalStorage\b|\bindexedDB\b/)
    }
  })
})
