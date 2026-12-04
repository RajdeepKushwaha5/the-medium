import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PHRASES, QUICK_NEED_IDS, phraseText } from '@/suggest/phrases.ts'
import { resetFakeEngine } from '@/test/fakeEngine.ts'
import { NEED_LABELS, Needs } from './Needs.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

beforeEach(() => resetFakeEngine())

describe('Needs (R10)', () => {
  it('has nine brass tiles', () => {
    render(<Needs language="en" onChoose={vi.fn()} />)
    const tiles = document.querySelectorAll('[data-tile-id^="need-"]')
    expect(tiles).toHaveLength(9)
    for (const tile of tiles) expect(tile.classList.contains('brass')).toBe(true)
  })

  for (const language of ['en', 'hi'] as const) {
    it(`shows one word per need and names the whole sentence, in ${language}`, () => {
      render(<Needs language={language} onChoose={vi.fn()} />)
      for (const id of QUICK_NEED_IDS) {
        const phrase = PHRASES.find((p) => p.id === id)
        if (!phrase) throw new Error(id)
        const word = NEED_LABELS[language][id]
        const tile = screen.getByRole('button', { name: `${word}. ${phraseText(phrase, language)}` })
        expect(tile.textContent).toBe(word)
        expect(tile.getAttribute('lang')).toBe(language)
      }
    })
  }

  it('speaks the whole sentence, not the word', () => {
    const onChoose = vi.fn()
    render(<Needs language="en" onChoose={onChoose} />)
    fireEvent.click(document.querySelector('[data-tile-id="need-water"]') as HTMLElement)
    expect(onChoose).toHaveBeenCalledWith('Some water, please.', 'water')
  })

  it('has an icon on every tile, hidden from assistive technology (R10.2)', () => {
    render(<Needs language="en" onChoose={vi.fn()} />)
    const icons = document.querySelectorAll('[data-tile-id^="need-"] svg')
    expect(icons).toHaveLength(9)
    for (const svg of icons) expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect([...icons].map((i) => i.getAttribute('data-icon'))).toEqual(['pain', 'water', 'toilet', 'move', 'hot', 'cold', 'yes', 'no', 'wait'])
  })

  it('draws the icons 56 px on roomy screens (the test window is 1024 x 768)', () => {
    render(<Needs language="en" onChoose={vi.fn()} />)
    expect(document.querySelector('[data-tile-id="need-pain"] svg')?.getAttribute('width')).toBe('56')
  })

  it('uses the need size for the word', () => {
    render(<Needs language="en" onChoose={vi.fn()} />)
    expect(screen.getByText('Water').className).toContain('t-need')
  })

  it('has a short label for every need in both languages', () => {
    for (const language of ['en', 'hi'] as const) {
      for (const id of QUICK_NEED_IDS) expect(NEED_LABELS[language][id].length).toBeGreaterThan(0)
    }
  })
})
