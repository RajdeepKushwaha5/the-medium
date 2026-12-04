import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Suggestion } from '@/suggest/ranking.ts'
import { resetFakeEngine } from '@/test/fakeEngine.ts'
import { Replies, sourceNote } from './Replies.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

const four: Suggestion[] = [
  { id: 'yes', text: 'Yes.', source: 'bank' },
  { id: 'personal-0', text: 'Put the cricket on!', source: 'personal' },
  { id: 'ai-1-2', text: 'Tea, please, with a little milk and no sugar at all, thank you very much indeed.', source: 'ai' },
  { id: 'no', text: 'No.', source: 'bank' },
]

beforeEach(() => resetFakeEngine())

describe('Replies (R9.1)', () => {
  it('shows four reply tiles with the sentence in the reply size', () => {
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    expect(document.querySelectorAll('[data-tile-id^="reply-"]')).toHaveLength(4)
    expect(screen.getByText('Yes.').className).toContain('t-reply')
  })

  it('shows a corner chip on smart and personal replies, and none on bank replies', () => {
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    expect(screen.getAllByText('suggested')).toHaveLength(1)
    expect(screen.getAllByText('your words')).toHaveLength(1)
    expect(sourceNote(four[0] as Suggestion)).toBeNull()
  })

  it('left aligns the tiles and uses the plaque tone', () => {
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    const tile = document.querySelector('[data-tile-id="reply-0"]')
    expect(tile?.className).toContain('tile-reply')
    expect(tile?.classList.contains('plaque')).toBe(true)
  })

  it('steps a short reply up to 150 percent and a long one down to 90 percent (R9.6)', () => {
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    expect((screen.getByText('Yes.') as HTMLElement).style.fontSize).toBe('calc(var(--fs-reply) * 1.5)')
    const long = screen.getByText(/Tea, please/) as HTMLElement
    expect(long.style.fontSize).toBe('calc(var(--fs-reply) * 0.9)')
  })

  it('marks the language of each tile, for Hindi', () => {
    render(<Replies suggestions={[{ id: 'yes', text: 'हाँ।', source: 'bank' }]} thinking={false} language="hi" onChoose={vi.fn()} />)
    expect(document.querySelector('[data-tile-id="reply-0"]')?.getAttribute('lang')).toBe('hi')
  })

  it('chooses the sentence and its id', () => {
    const onChoose = vi.fn()
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={onChoose} />)
    fireEvent.click(document.querySelector('[data-tile-id="reply-1"]') as HTMLElement)
    expect(onChoose).toHaveBeenCalledWith('Put the cricket on!', 'personal-0')
  })

  it('fades each new set in (the tile class is switched off by reduced motion)', () => {
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    expect(document.querySelector('[data-tile-id="reply-0"]')?.className).toContain('crossfade')
  })

  it('mounts new tiles when the replies change', () => {
    const { rerender } = render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    const before = document.querySelector('[data-tile-id="reply-0"]')
    rerender(<Replies suggestions={[{ id: 'ai-2-0', text: 'New.', source: 'ai' }, ...four.slice(1)]} thinking={false} language="en" onChoose={vi.fn()} />)
    expect(document.querySelector('[data-tile-id="reply-0"]')).not.toBe(before)
    expect(screen.getByText('New.')).toBeTruthy()
  })
})

describe('the thinking ribbon (R9.2)', () => {
  it('shows while smart replies are fetched, and the offline replies stay usable', () => {
    const onChoose = vi.fn()
    render(<Replies suggestions={four} thinking language="en" onChoose={onChoose} />)
    const ribbon = document.querySelector('[data-ribbon]')
    expect(ribbon).not.toBeNull()
    expect(ribbon?.className).toContain('shimmer')
    expect(ribbon?.getAttribute('aria-hidden')).toBe('true')
    fireEvent.click(document.querySelector('[data-tile-id="reply-0"]') as HTMLElement)
    expect(onChoose).toHaveBeenCalledWith('Yes.', 'yes')
  })

  it('is absent when nothing is being fetched', () => {
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    expect(document.querySelector('[data-ribbon]')).toBeNull()
  })
})

describe('the reply being spoken (R15.1)', () => {
  it('lights only the spoken tile, gives it dark text and speaking bars, and leaves the others plaque', () => {
    render(<Replies suggestions={four} thinking={false} language="en" speakingText="No." onChoose={vi.fn()} />)
    const lit = document.querySelectorAll('.is-speaking')
    expect(lit).toHaveLength(1)
    expect(lit[0]?.getAttribute('data-tile-id')).toBe('reply-3')
    expect(lit[0]?.classList.contains('lit')).toBe(true)
    expect(lit[0]?.querySelector('[data-reply-speaking]')).not.toBeNull()
    expect(document.querySelectorAll('[data-reply-speaking]')).toHaveLength(1)
    expect(document.querySelector('[data-tile-id="reply-0"]')?.classList.contains('plaque')).toBe(true)
  })
  it('does not force a pale text colour on the sentence, so the tile tone sets it', () => {
    render(<Replies suggestions={four} thinking={false} language="en" speakingText="No." onChoose={vi.fn()} />)
    expect(screen.getByText('No.').className).not.toMatch(/text-parchment|text-brass/)
  })
  it('lights nothing when nothing is spoken, and the source chip sits in the corner, not in the text', () => {
    render(<Replies suggestions={four} thinking={false} language="en" onChoose={vi.fn()} />)
    expect(document.querySelectorAll('.is-speaking')).toHaveLength(0)
    const chip = document.querySelector('[data-source-chip]')
    expect(chip?.closest('.tile-content')).toBeNull()
  })
})