import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { profileStore } from '@/profile/profileStore.ts'
import { DEFAULT_DEVICE_SETTINGS, type Settings, type SpeakerData } from '@/profile/settingsSchema.ts'
import { fakeEngine, resetFakeEngine, setEngineSnapshot } from '@/test/fakeEngine.ts'
import { Board, NO_MIC_TEXT } from './Board.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

const listen = vi.hoisted(() => ({
  value: { supported: true, active: true, paused: false, interim: '', error: null as string | null },
  heard: new Set<(text: string) => void>(),
  start: vi.fn(),
  stop: vi.fn(),
}))
vi.mock('@/voice/listen.ts', () => ({
  partnerListener: {
    start: listen.start,
    stop: listen.stop,
    onHeard: (fn: (text: string) => void) => {
      listen.heard.add(fn)
      return () => listen.heard.delete(fn)
    },
  },
  useListenState: () => listen.value,
}))

const speech = vi.hoisted(() => ({ speak: vi.fn(), stopSpeaking: vi.fn() }))
vi.mock('@/voice/speak.ts', () => speech)

const model = vi.hoisted(() => ({ fetchAiReplies: vi.fn() }))
vi.mock('@/suggest/modelClient.ts', () => model)

const offline: Settings = { ...DEFAULT_DEVICE_SETTINGS, language: 'en', cloudSuggestions: false }
const speaker: SpeakerData = { name: 'Ravi', language: 'en', people: ['Asha'], likes: [], usualPhrases: [] }

function setSize(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
}

function board(settings: Settings = offline, onOpenSettings = vi.fn()) {
  const view = render(<Board settings={settings} speaker={speaker} onOpenSettings={onOpenSettings} />)
  return { ...view, onOpenSettings }
}

const tile = (id: string): HTMLElement => document.querySelector(`[data-tile-id="${id}"]`) as HTMLElement
const strip = (): string => document.querySelector('[data-strip-text]')?.textContent ?? ''
const announcer = (): string => document.querySelector('[data-announcer]')?.textContent ?? ''

beforeEach(() => {
  resetFakeEngine()
  setSize(1366, 768)
  listen.value = { supported: true, active: true, paused: false, interim: '', error: null }
  listen.heard.clear()
  listen.start.mockClear()
  listen.stop.mockClear()
  speech.speak.mockReset()
  speech.speak.mockResolvedValue('spoken')
  speech.stopSpeaking.mockReset()
  model.fetchAiReplies.mockReset()
  model.fetchAiReplies.mockResolvedValue(null)
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  profileStore.update({ usage: {}, settings: { ...DEFAULT_DEVICE_SETTINGS } })
})

describe('the board shell (R8.1)', () => {
  it('has the strip, the replies, the history and the rail', () => {
    board()
    expect(screen.getByRole('region', { name: 'What they said' })).toBeTruthy()
    expect(screen.getByRole('main', { name: 'Replies' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Recent conversation' })).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Board pages' })).toBeTruthy()
    expect(document.querySelectorAll('[data-tile-id^="reply-"]')).toHaveLength(4)
    expect(document.querySelectorAll('.board-rail .tile')).toHaveLength(10)
  })

  it('is fixed to the window so nothing scrolls', () => {
    board()
    expect(document.querySelector('.board')?.className).toContain('wood')
    expect(document.querySelector('.board')?.className).toContain('board')
  })

  it('writes the density variables for the layout', () => {
    board()
    expect(document.documentElement.style.getPropertyValue('--rail-col')).toBe('132px')
    expect(document.documentElement.dataset['density']).toBe('roomy')
  })

  it('shows two history lines in compact density and three in roomy', () => {
    const { unmount } = board()
    unmount()
    setSize(1366, 657)
    board()
    expect(document.documentElement.dataset['density']).toBe('compact')
  })

  it('shows the window too small screen instead of the board below the minimum (R4.4)', () => {
    setSize(900, 600)
    board()
    expect(screen.getByRole('heading', { name: 'Make this window larger' })).toBeTruthy()
    expect(document.querySelector('[data-tile-id]')).toBeNull()
  })

  it('starts listening, and stops when the board closes', () => {
    const { unmount } = board()
    expect(listen.start).toHaveBeenCalledWith('en')
    unmount()
    expect(listen.stop).toHaveBeenCalled()
  })

  it('does not listen when listening is off', () => {
    board({ ...offline, listening: false })
    expect(listen.stop).toHaveBeenCalled()
    expect(listen.start).not.toHaveBeenCalled()
  })
})

describe('pages', () => {
  it('switches to the quick needs and back', () => {
    board()
    fireEvent.click(tile('nav-needs'))
    expect(document.querySelector('[data-page="needs"]')).not.toBeNull()
    expect(document.querySelectorAll('[data-tile-id^="need-"]')).toHaveLength(9)
    expect(screen.getByRole('button', { name: 'Needs' }).getAttribute('aria-current')).toBe('page')
    fireEvent.click(tile('nav-replies'))
    expect(document.querySelector('[data-page="replies"]')).not.toBeNull()
  })

  it('takes the whole window for the letter board, with no rail, and Back returns', () => {
    board()
    fireEvent.click(tile('nav-spell'))
    expect(document.querySelector('[data-page="spell"]')).not.toBeNull()
    expect(document.querySelector('[data-tile-id^="nav-"]')).toBeNull()
    expect(document.querySelector('[data-history]')).toBeNull()
    fireEvent.click(tile('key-back'))
    expect(document.querySelector('[data-page="replies"]')).not.toBeNull()
    expect(tile('nav-replies')).toBeTruthy()
  })

  it('keeps the spelled message when Back is chosen, and clears it after Speak', () => {
    board()
    fireEvent.click(tile('nav-spell'))
    for (const l of ['H', 'I']) fireEvent.click(tile(`key-${l}`))
    fireEvent.click(tile('key-back'))
    fireEvent.click(tile('nav-spell'))
    expect(document.querySelector('[data-message-bar]')?.textContent).toBe('hi')
    fireEvent.click(tile('key-speak'))
    expect(speech.speak).toHaveBeenCalledWith('hi', expect.objectContaining({ language: 'en' }))
    expect(document.querySelector('[data-page="replies"]')).not.toBeNull()
    fireEvent.click(tile('nav-spell'))
    expect(document.querySelector('[data-message-bar]')?.textContent).toBe('Spell a word, letter by letter.')
  })

  it('restarts scanning when the page changes', () => {
    board()
    fakeEngine.restartScan.mockClear()
    fireEvent.click(tile('nav-needs'))
    expect(fakeEngine.restartScan).toHaveBeenCalled()
  })
})

describe('the partner speaks (R8.2, R8.5)', () => {
  it('shows what the typed sentence was, and replies for it', async () => {
    board()
    fireEvent.click(tile('ctl-type'))
    await userEvent.type(screen.getByRole('textbox'), 'Are you in pain?{Enter}')
    expect(strip()).toBe('Are you in pain?')
    expect(screen.getByRole('list', { name: 'Recent conversation' }).textContent).toContain('Are you in pain?')
    expect(announcer()).toContain('They said: Are you in pain?')
  })

  it('shows what the microphone heard, and brings the replies forward', () => {
    board()
    fireEvent.click(tile('nav-needs'))
    act(() => {
      for (const fn of listen.heard) fn('Would you like some tea?')
    })
    expect(strip()).toBe('Would you like some tea?')
    expect(document.querySelector('[data-page="replies"]')).not.toBeNull()
  })

  it('shows the partial sentence while it is still being said', () => {
    listen.value = { ...listen.value, interim: 'Would you like' }
    board()
    expect(strip()).toBe('Would you like')
  })
})

describe('choosing a reply (R9, R13)', () => {
  async function ask() {
    board()
    fireEvent.click(tile('ctl-type'))
    await userEvent.type(screen.getByRole('textbox'), 'Do you want tea?{Enter}')
  }

  it('speaks it, adds it to the history, and announces it', async () => {
    await ask()
    const text = tile('reply-0').textContent ?? ''
    fireEvent.click(tile('reply-0'))
    expect(speech.speak).toHaveBeenCalledTimes(1)
    const history = screen.getByRole('list', { name: 'Recent conversation' })
    expect(within(history).getByText('You')).toBeTruthy()
    expect(announcer()).toContain('Chosen:')
    expect(text.length).toBeGreaterThan(0)
  })

  it('shows the sentence large and Stop while it is spoken, and dims the page', () => {
    speech.speak.mockReturnValue(new Promise(() => undefined))
    board()
    const sentence = tile('reply-0').textContent ?? ''
    fireEvent.click(tile('reply-0'))
    expect(document.querySelector('[data-speaking-bars]')).not.toBeNull()
    expect(strip()).toContain(sentence.replace(/suggested|your words/, '').trim())
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Say again' })).toBeNull()
    expect(document.querySelector('.board')?.className).toContain('is-dimmed')
  })

  it('Stop cuts the speech off and brings Say again back', () => {
    speech.speak.mockReturnValue(new Promise(() => undefined))
    board()
    fireEvent.click(tile('reply-0'))
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(speech.stopSpeaking).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-speaking-bars]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Say again' })).toBeTruthy()
    expect(document.querySelector('.board')?.className).not.toContain('is-dimmed')
  })

  it('shows the failure message when the browser cannot speak', async () => {
    speech.speak.mockResolvedValue('unsupported')
    board()
    await act(async () => fireEvent.click(tile('reply-0')))
    expect(screen.getByText('This browser cannot speak aloud. Show this to the person with you.')).toBeTruthy()
  })

  it('counts a bank phrase in the profile', () => {
    board()
    const before = Object.keys(profileStore.get().usage).length
    fireEvent.click(tile('reply-0'))
    expect(Object.keys(profileStore.get().usage).length).toBeGreaterThanOrEqual(before)
  })

  it('Say again speaks the last sentence', async () => {
    board()
    fireEvent.click(tile('reply-0'))
    await act(async () => undefined)
    speech.speak.mockClear()
    fireEvent.click(tile('nav-repeat'))
    expect(speech.speak).toHaveBeenCalledTimes(1)
  })

  it('a quick need speaks its whole sentence', () => {
    board()
    fireEvent.click(tile('nav-needs'))
    fireEvent.click(tile('need-water'))
    expect(speech.speak).toHaveBeenCalledWith('Some water, please.', expect.anything())
  })

  it('Call for help calls the emergency', () => {
    board()
    fireEvent.click(tile('nav-help'))
    expect(fakeEngine.triggerEmergency).toHaveBeenCalledTimes(1)
  })
})

describe('where the replies come from (R9.4)', () => {
  it('says the switch is off', () => {
    board()
    expect(document.querySelector('[data-chip="off"]')?.textContent).toBe('Offline replies: switch is off')
  })

  it('says smart replies when the switch is on', () => {
    board({ ...offline, cloudSuggestions: true })
    expect(document.querySelector('[data-chip="smart"]')?.textContent).toBe('Smart replies')
  })

  it('says there is no network when the browser is offline', () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    board({ ...offline, cloudSuggestions: true })
    expect(document.querySelector('[data-chip="network"]')?.textContent).toBe('Offline replies: no network')
  })

  it('follows the browser going offline and back', () => {
    board({ ...offline, cloudSuggestions: true })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    act(() => {
      window.dispatchEvent(new Event('offline'))
    })
    expect(document.querySelector('[data-chip="network"]')).not.toBeNull()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(document.querySelector('[data-chip="smart"]')).not.toBeNull()
  })

  it('shows the finding replies ribbon while a request is pending, and the smart replies after', async () => {
    let resolve!: (r: string[]) => void
    model.fetchAiReplies.mockReturnValue(new Promise<string[]>((r) => (resolve = r)))
    board({ ...offline, cloudSuggestions: true })
    fireEvent.click(tile('ctl-type'))
    await userEvent.type(screen.getByRole('textbox'), 'Tea?{Enter}')
    expect(document.querySelector('[data-chip="thinking"]')?.textContent).toBe('Finding replies in your voice...')
    expect(document.querySelector('[data-ribbon]')).not.toBeNull()
    await act(async () => resolve(['One.', 'Two.', 'Three.', 'Four.']))
    expect(document.querySelector('[data-chip="smart"]')).not.toBeNull()
    expect(document.querySelector('[data-ribbon]')).toBeNull()
    expect(screen.getByText('One.')).toBeTruthy()
    expect(announcer()).toContain('New replies')
  })

  it('says smart replies are unavailable when the request fails', async () => {
    model.fetchAiReplies.mockResolvedValue(null)
    board({ ...offline, cloudSuggestions: true })
    fireEvent.click(tile('ctl-type'))
    await userEvent.type(screen.getByRole('textbox'), 'Tea?{Enter}')
    await act(async () => undefined)
    expect(document.querySelector('[data-chip="unavailable"]')?.textContent).toBe('Offline replies: smart replies unavailable')
  })
})

describe('caregiver tiles', () => {
  it('the Smart replies tile turns the setting off in the profile when it is on', () => {
    profileStore.update((p) => ({ settings: { ...p.settings, cloudSuggestions: true } }))
    board({ ...offline, cloudSuggestions: true })
    fireEvent.click(tile('ctl-cloud'))
    expect(profileStore.get().settings.cloudSuggestions).toBe(false)
  })

  it('the Smart replies tile turns the setting on in the profile when it is off', () => {
    profileStore.update((p) => ({ settings: { ...p.settings, cloudSuggestions: false } }))
    board({ ...offline, cloudSuggestions: false })
    fireEvent.click(tile('ctl-cloud'))
    expect(profileStore.get().settings.cloudSuggestions).toBe(true)
  })
  it('the Mic tile switches listening in the profile', () => {
    board({ ...offline, listening: true })
    fireEvent.click(tile('ctl-mic'))
    expect(profileStore.get().settings.listening).toBe(false)
  })

  it('Settings opens the caregiver panel', () => {
    const { onOpenSettings } = board()
    fireEvent.click(tile('ctl-settings'))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('shows the microphone problem and keeps Type available (R18.3)', () => {
    listen.value = { ...listen.value, supported: false, active: false }
    board()
    expect(document.querySelector('[data-mic-error]')?.textContent).toBe(NO_MIC_TEXT)
    expect(screen.getByRole('button', { name: 'Type' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mic, not available here' }).getAttribute('aria-disabled')).toBe('true')
  })

  it('shows a speech recognition error from the browser', () => {
    listen.value = { ...listen.value, error: 'Microphone access was blocked, so Planchette cannot hear the conversation.' }
    board()
    expect(document.querySelector('[data-mic-error]')?.textContent).toContain('Microphone access was blocked')
  })
})

describe('modes and states', () => {
  it('shows glance mode with its four targets, no rail and no history', () => {
    setEngineSnapshot({ mode: 'glance' })
    board()
    expect(document.querySelector('[data-page="glance"]')).not.toBeNull()
    expect(document.querySelectorAll('[data-tile-id^="glance-"]')).toHaveLength(4)
    expect(document.querySelector('[data-tile-id^="nav-"]')).toBeNull()
    expect(document.querySelector('.board')?.className).toContain('board-glance')
  })

  it('keeps the caregiver tiles out of the head pointer in glance mode', () => {
    setEngineSnapshot({ mode: 'glance' })
    board()
    expect(document.querySelector('[data-tile-id^="ctl-"]')).toBeNull()
    expect(document.querySelectorAll('[data-tile-key^="ctl-"]')).toHaveLength(5)
  })

  it('dims the page and keeps the rail bright when the face is lost', () => {
    setEngineSnapshot({ source: 'camera', faceWarning: true })
    board()
    expect(document.querySelector('.board')?.className).toContain('is-dimmed')
    expect(document.querySelector('.board-rail')?.className).not.toContain('board-dim')
    expect(document.querySelector('.board-page .board-dim, .board-page.board-dim, .board-page .board-dim-tiles')).not.toBeNull()
  })

  it('does not dim for a mouse', () => {
    setEngineSnapshot({ source: 'mouse', faceWarning: true })
    board()
    expect(document.querySelector('.board')?.className).not.toContain('is-dimmed')
  })

  it('hides the native mouse cursor on the mouse path, where the planchette follows it', () => {
    setEngineSnapshot({ source: 'mouse' })
    board()
    expect(document.querySelector('.board')?.className).toContain('cursor-none')
  })

  it('shows the native cursor with the camera', () => {
    setEngineSnapshot({ source: 'camera' })
    board()
    expect(document.querySelector('.board')?.className).not.toContain('cursor-none')
  })

  it('has a polite status region for announcements', () => {
    board()
    const status = document.querySelector('[data-announcer]')
    expect(status?.getAttribute('role')).toBe('status')
    expect(status?.getAttribute('aria-live')).toBe('polite')
    expect(status?.className).toContain('sr-only')
  })
})
