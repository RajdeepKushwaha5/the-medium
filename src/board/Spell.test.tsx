import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetFakeEngine } from '@/test/fakeEngine.ts'
import { Spell, SPELL_PLACEHOLDER } from './Spell.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

function setWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
}

/** The board keeps the message; this does the same for the test. */
function Harness({ onSpeak = vi.fn(), onBack = vi.fn(), onHelp = vi.fn(), words = [] as string[], start = '' }) {
  const [message, setMessage] = useState(start)
  return <Spell message={message} onMessage={setMessage} personalWords={words} onSpeak={onSpeak} onBack={onBack} onHelp={onHelp} />
}

const key = (id: string): HTMLElement => document.querySelector(`[data-tile-id="${id}"]`) as HTMLElement
const bar = (): string => document.querySelector('[data-message-bar]')?.textContent ?? ''

beforeEach(() => {
  resetFakeEngine()
  setWidth(1366)
})

describe('Spell (R11)', () => {
  it('shows the placeholder, a solid caret and 26 letter keys', () => {
    render(<Harness />)
    expect(bar()).toBe(SPELL_PLACEHOLDER)
    expect(document.querySelector('[data-message-bar] .caret')).not.toBeNull()
    expect(document.querySelectorAll('[data-tile-id^="key-"]:not([data-tile-id="key-space"], [data-tile-id="key-delete"], [data-tile-id="key-back"], [data-tile-id="key-more"], [data-tile-id="key-speak"])')).toHaveLength(26)
  })

  it('has the message bar as a polite status', () => {
    render(<Harness />)
    const status = screen.getByRole('status', { name: 'Message so far' })
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('uses 10 columns from 1280 px wide and 7 below', () => {
    render(<Harness />)
    expect(document.querySelector('[data-page="spell"]')?.getAttribute('data-columns')).toBe('10')
  })

  it('uses 7 columns on a narrow window', () => {
    setWidth(1024)
    render(<Harness />)
    expect(document.querySelector('[data-page="spell"]')?.getAttribute('data-columns')).toBe('7')
  })

  it('has no rail and no history on this page', () => {
    render(<Harness />)
    expect(document.querySelector('[data-tile-id^="nav-"]')).toBeNull()
    expect(document.querySelector('[data-history]')).toBeNull()
  })

  it('builds the message from letters, space and delete', () => {
    render(<Harness />)
    for (const id of ['key-H', 'key-I', 'key-space', 'key-T', 'key-H']) fireEvent.click(key(id))
    expect(bar()).toBe('hi th')
    fireEvent.click(key('key-delete'))
    expect(bar()).toBe('hi t')
  })

  it('does not put two spaces together', () => {
    render(<Harness start="hi" />)
    fireEvent.click(key('key-space'))
    fireEvent.click(key('key-space'))
    expect(bar()).toBe('hi ')
  })
})

describe('word prediction (R11.3)', () => {
  it('shows predictions for the typed letters and completes the word when one is chosen', () => {
    render(<Harness start="hel" />)
    expect(key('predict-0')).toBeTruthy()
    const first = key('predict-0').getAttribute('aria-label') ?? ''
    expect(first.startsWith('hel')).toBe(true)
    fireEvent.click(key('predict-0'))
    expect(bar().trim().startsWith(first)).toBe(true)
  })

  it('never shows an empty slot: all four predictions are tiles, with letters typed or not', () => {
    for (const start of ['hel', 'zzq', '', 'hello ']) {
      const { unmount } = render(<Harness start={start} />)
      expect(document.querySelectorAll('[data-empty-prediction]')).toHaveLength(0)
      expect(document.querySelectorAll('[data-tile-id^="predict-"]')).toHaveLength(4)
      unmount()
    }
  })
  it('uses the speaker personal words', () => {
    render(<Harness start="as" words={['Asha']} />)
    const names = [...document.querySelectorAll('[data-tile-id^="predict-"]')].map((t) => t.getAttribute('aria-label'))
    expect(names.map((n) => n?.toLowerCase())).toContain('asha')
  })

  it('keeps the whole word in the name when it is cut on screen', () => {
    render(<Harness start="int" words={['International']} />)
    const tile = [...document.querySelectorAll('[data-tile-id^="predict-"]')].find((t) => /international/i.test(t.getAttribute('aria-label') ?? ''))
    expect(tile).toBeDefined()
    expect(tile?.querySelector('.tile-ellipsis')).not.toBeNull()
  })
})

describe('Speak and Back (R11.4, R11.6)', () => {
  it('is disabled and not a head target while the message is empty', () => {
    render(<Harness />)
    const speak = screen.getByRole('button', { name: 'Speak' })
    expect(speak.getAttribute('aria-disabled')).toBe('true')
    expect(speak.hasAttribute('data-tile-id')).toBe(false)
  })

  it('is lit when there is something to say, and speaks the message', () => {
    const onSpeak = vi.fn()
    render(<Harness onSpeak={onSpeak} start="water please" />)
    const speak = key('key-speak')
    expect(speak.classList.contains('lit')).toBe(true)
    fireEvent.click(speak)
    expect(onSpeak).toHaveBeenCalledWith('water please')
  })

  it('is still disabled for a message of only spaces', () => {
    render(<Harness start="   " />)
    expect(screen.getByRole('button', { name: 'Speak' }).getAttribute('aria-disabled')).toBe('true')
  })

  it('goes back when Back is chosen', () => {
    const onBack = vi.fn()
    render(<Harness onBack={onBack} />)
    fireEvent.click(key('key-back'))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('draws letters as capitals in the display face and labels in the body face', () => {
    render(<Harness />)
    expect(key('key-A').querySelector('.t-key-letter')?.textContent).toBe('A')
    expect(key('key-space').querySelector('.t-key-label')?.textContent).toBe('Space')
  })
})

describe('the symbols page behind More (R11.5)', () => {
  it('opens a seven key page with Back and Call for help', () => {
    render(<Harness start="how are you" />)
    fireEvent.click(key('key-more'))
    expect(document.querySelector('[data-page="spell-symbols"]')).not.toBeNull()
    expect(['sym-question', 'sym-period', 'sym-comma', 'sym-exclaim', 'key-clear', 'sym-back', 'sym-help'].map((id) => key(id) !== null)).toEqual([true, true, true, true, true, true, true])
    expect(document.querySelectorAll('[data-tile-id]')).toHaveLength(7)
  })

  it('Call for help raises the emergency alert (review-three-chairs B-01: the letter board had no emergency path)', () => {
    const onHelp = vi.fn()
    render(<Harness start="how are you" onHelp={onHelp} />)
    fireEvent.click(key('key-more'))
    fireEvent.click(key('sym-help'))
    expect(onHelp).toHaveBeenCalledTimes(1)
  })

  it('adds a mark after the last word', () => {
    render(<Harness start="how are you " />)
    fireEvent.click(key('key-more'))
    fireEvent.click(key('sym-question'))
    expect(bar()).toBe('how are you? ')
  })

  it('clears the message', () => {
    render(<Harness start="something" />)
    fireEvent.click(key('key-more'))
    fireEvent.click(key('key-clear'))
    expect(bar()).toBe(SPELL_PLACEHOLDER)
  })

  it('returns to the letters with Back, keeping the message', () => {
    render(<Harness start="hello" />)
    fireEvent.click(key('key-more'))
    fireEvent.click(key('sym-back'))
    expect(document.querySelector('[data-page="spell"]')).not.toBeNull()
    expect(bar()).toBe('hello')
  })
})
