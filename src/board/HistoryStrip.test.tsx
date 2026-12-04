import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Turn } from '../../shared/suggestSchema.ts'
import { EMPTY_HISTORY_TEXT, HistoryStrip } from './HistoryStrip.tsx'

function turns(n: number): Turn[] {
  return Array.from({ length: n }, (_, i) => ({ who: i % 2 === 0 ? 'partner' : 'speaker', text: `Line ${i + 1}` }) as Turn)
}

describe('HistoryStrip (R13.4, R13.5)', () => {
  it('says the conversation will appear here when it is empty', () => {
    render(<HistoryStrip turns={[]} count={3} />)
    expect(screen.getByText(EMPTY_HISTORY_TEXT)).toBeTruthy()
    expect(EMPTY_HISTORY_TEXT).toBe('The conversation will appear here.')
  })

  it('shows one turn', () => {
    render(<HistoryStrip turns={turns(1)} count={3} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('shows the last three turns, newest at the bottom', () => {
    render(<HistoryStrip turns={turns(30)} count={3} />)
    const items = screen.getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual(['YouLine 28', 'TheyLine 29', 'YouLine 30'])
  })

  it('shows two turns in compact density', () => {
    render(<HistoryStrip turns={turns(30)} count={2} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[1]?.textContent).toContain('Line 30')
  })

  it('labels the speaker You in brass and the partner They in muted text', () => {
    render(<HistoryStrip turns={[{ who: 'partner', text: 'Tea?' }, { who: 'speaker', text: 'Yes.' }]} count={3} />)
    const [partner, speaker] = screen.getAllByRole('listitem')
    expect(within(partner as HTMLElement).getByText('They').className).toContain('text-parchment-muted')
    expect(within(speaker as HTMLElement).getByText('You').className).toContain('text-brass-300')
    expect(within(speaker as HTMLElement).getByText('You').className).toContain('font-bold')
  })

  it('is a named list with the full text of each line, cut only on screen', () => {
    const long = 'A very long sentence '.repeat(10).trim()
    render(<HistoryStrip turns={[{ who: 'speaker', text: long }]} count={3} />)
    const list = screen.getByRole('list', { name: 'Recent conversation' })
    expect(within(list).getByText(long)).toBeTruthy()
    expect(within(list).getByText(long).className).toContain('truncate')
  })

  it('uses the history size', () => {
    render(<HistoryStrip turns={turns(2)} count={3} />)
    expect(screen.getByRole('list').className).toContain('t-history')
  })
})
