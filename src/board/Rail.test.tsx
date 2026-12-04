import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetFakeEngine } from '@/test/fakeEngine.ts'
import { cloudLabel, MIC_TEXT, micState, Rail, type Page } from './Rail.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

function handlers() {
  return {
    onPage: vi.fn(),
    onSayAgain: vi.fn(),
    onStop: vi.fn(),
    onHelp: vi.fn(),
    onToggleMic: vi.fn(),
    onType: vi.fn(),
    onToggleCloud: vi.fn(),
    onToggleFullscreen: vi.fn(),
    onSettings: vi.fn(),
  }
}

function rail(over: Partial<Parameters<typeof Rail>[0]> = {}, h = handlers()) {
  const view = render(
    <Rail
      page={'replies' as Page}
      speaking={false}
      canRepeat
      mic="listening"
      micLive
      cloudOn
      fullscreen={{ supported: true, active: false }}
      {...h}
      {...over}
    />,
  )
  return { ...view, h }
}

beforeEach(() => resetFakeEngine())

describe('the rail (R8.6)', () => {
  it('has the left column of speaker tiles in order', () => {
    rail()
    const nav = screen.getByRole('navigation', { name: 'Board pages' })
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(['Replies', 'Needs', 'Spell', 'Say again', 'Call for help'])
  })

  it('has the right column of caregiver tiles in order, in a named region', () => {
    rail()
    const region = screen.getByRole('region', { name: 'Caregiver controls' })
    const names = within(region).getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['MicListening', 'Type', 'Smart repliesOn', 'Full screen', 'Settings'])
  })

  it('has ten tiles, each 120 px or more', () => {
    rail()
    const tiles = document.querySelectorAll('.board-rail .tile')
    expect(tiles).toHaveLength(10)
    for (const tile of tiles) expect(tile.className).toContain('min-h-[120px]')
  })
})

describe('current page (R8.7)', () => {
  for (const [page, name] of [['replies', 'Replies'], ['needs', 'Needs'], ['spell', 'Spell']] as const) {
    it(`marks ${name} as the current page with a check badge`, () => {
      rail({ page })
      const current = screen.getByRole('button', { name })
      expect(current.getAttribute('aria-current')).toBe('page')
      expect(current.querySelector('.tile-badge')).not.toBeNull()
      expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
    })
  }

  it('changes page when a page tile is chosen', () => {
    const { h } = rail()
    fireEvent.click(screen.getByRole('button', { name: 'Needs' }))
    expect(h.onPage).toHaveBeenCalledWith('needs')
    fireEvent.click(screen.getByRole('button', { name: 'Spell' }))
    expect(h.onPage).toHaveBeenCalledWith('spell')
  })
})

describe('smart replies switch (R8.8)', () => {
  it('says what it does to privacy when on', () => {
    rail({ cloudOn: true })
    const tile = screen.getByRole('button', { name: /^Smart replies, on/ })
    expect(tile.getAttribute('aria-label')).toBe('Smart replies, on. Only text is sent. Video never leaves this device.')
    expect(tile.getAttribute('aria-pressed')).toBe('true')
    expect(tile.textContent).toBe('Smart repliesOn')
  })

  it('says the replies are offline when off, and shows Off on the tile', () => {
    rail({ cloudOn: false })
    const tile = screen.getByRole('button', { name: 'Smart replies, off. Using offline replies.' })
    expect(tile.getAttribute('aria-pressed')).toBe('false')
    expect(tile.textContent).toBe('Smart repliesOff')
  })

  it('toggles when chosen', () => {
    const { h } = rail()
    fireEvent.click(screen.getByRole('button', { name: /^Smart replies/ }))
    expect(h.onToggleCloud).toHaveBeenCalledTimes(1)
  })

  it('has the labels in one place', () => {
    expect(cloudLabel(true)).toContain('Video never leaves this device')
    expect(cloudLabel(false)).toContain('offline replies')
  })
})

describe('microphone tile (R8.4)', () => {
  it('maps the three facts to four states', () => {
    expect(micState(false, true, false)).toBe('unsupported')
    expect(micState(true, false, false)).toBe('off')
    expect(micState(true, true, true)).toBe('paused')
    expect(micState(true, true, false)).toBe('listening')
  })

  it('shows a short word on the tile and the full sentence in the name', () => {
    expect(MIC_TEXT.listening.word).toBe('Listening')
    for (const state of ['unsupported', 'off', 'paused', 'listening'] as const) {
      const { unmount } = rail({ mic: state, micLive: false })
      const tile = screen.getByRole('button', { name: MIC_TEXT[state].label })
      expect(tile.textContent).toContain(MIC_TEXT[state].word)
      expect(tile.getAttribute('aria-label')?.startsWith('Mic')).toBe(true)
      unmount()
    }
  })

  it('is disabled when the browser has no speech recognition', () => {
    rail({ mic: 'unsupported', micLive: false })
    expect(screen.getByRole('button', { name: MIC_TEXT.unsupported.label }).getAttribute('aria-disabled')).toBe('true')
  })

  it('shows the live dot only while listening', () => {
    const { unmount } = rail({ micLive: true })
    expect(document.querySelector('.mic-dot')).not.toBeNull()
    unmount()
    rail({ micLive: false })
    expect(document.querySelector('.mic-dot')).toBeNull()
  })

  it('toggles listening when chosen', () => {
    const { h } = rail()
    fireEvent.click(screen.getByRole('button', { name: /^Mic, listening/ }))
    expect(h.onToggleMic).toHaveBeenCalledTimes(1)
  })
})

describe('say again and stop (R13.1)', () => {
  it('shows Say again, and it says the last sentence when chosen', () => {
    const { h } = rail()
    fireEvent.click(screen.getByRole('button', { name: 'Say again' }))
    expect(h.onSayAgain).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull()
  })

  it('disables Say again until the speaker has said something', () => {
    const { h } = rail({ canRepeat: false })
    const tile = screen.getByRole('button', { name: 'Say again' })
    expect(tile.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(tile)
    expect(h.onSayAgain).not.toHaveBeenCalled()
  })

  it('shows Stop in its place while speaking, as a lit tile', () => {
    const { h } = rail({ speaking: true })
    expect(screen.queryByRole('button', { name: 'Say again' })).toBeNull()
    const stop = screen.getByRole('button', { name: 'Stop' })
    expect(stop.classList.contains('lit')).toBe(true)
    fireEvent.click(stop)
    expect(h.onStop).toHaveBeenCalledTimes(1)
  })
})

describe('other tiles', () => {
  it('Call for help is the danger tone and calls help', () => {
    const { h } = rail()
    const help = screen.getByRole('button', { name: 'Call for help' })
    expect(help.classList.contains('danger')).toBe(true)
    fireEvent.click(help)
    expect(h.onHelp).toHaveBeenCalledTimes(1)
  })

  it('Type and Settings call their handlers', () => {
    const { h } = rail()
    fireEvent.click(screen.getByRole('button', { name: 'Type' }))
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(h.onType).toHaveBeenCalledTimes(1)
    expect(h.onSettings).toHaveBeenCalledTimes(1)
  })

  it('Full screen says what it will do, and is disabled where it is not available', () => {
    const { unmount } = rail({ fullscreen: { supported: true, active: true } })
    expect(screen.getByRole('button', { name: 'Leave full screen' })).toBeTruthy()
    unmount()
    rail({ fullscreen: { supported: false, active: false } })
    expect(screen.getByRole('button', { name: 'Full screen' }).getAttribute('aria-disabled')).toBe('true')
  })

  it('every icon is decorative', () => {
    rail()
    for (const svg of document.querySelectorAll('.board-rail svg')) expect(svg.getAttribute('aria-hidden')).toBe('true')
  })
})
