import { describe, expect, it } from 'vitest'
import { LETTERS, spellLayout, spellLayoutForWidth, SYMBOL_KEYS, type Slot, type SpellLayout } from './spellLayout.ts'

function cells(layout: SpellLayout): Map<string, Slot> {
  const taken = new Map<string, Slot>()
  for (const slot of layout.slots) {
    for (let c = slot.col; c < slot.col + slot.span; c += 1) {
      const key = `${slot.row},${c}`
      if (taken.has(key)) throw new Error(`overlap at ${key}: ${taken.get(key)?.id} and ${slot.id}`)
      taken.set(key, slot)
    }
  }
  return taken
}

describe('spellLayout (R11.2, design.md section 5.6)', () => {
  for (const [columns, rows] of [[10, 4], [7, 5]] as const) {
    describe(`${columns} columns by ${rows} rows`, () => {
      const layout = spellLayout(columns)

      it('has that many columns and rows', () => {
        expect(layout.columns).toBe(columns)
        expect(layout.rows).toBe(rows)
      })

      it('has no overlapping slots', () => {
        expect(() => cells(layout)).not.toThrow()
      })

      it('fills every cell of the grid', () => {
        expect(cells(layout).size).toBe(columns * rows)
      })

      it('keeps every slot inside the grid', () => {
        for (const s of layout.slots) {
          expect(s.col).toBeGreaterThanOrEqual(1)
          expect(s.col + s.span - 1).toBeLessThanOrEqual(columns)
          expect(s.row).toBeGreaterThanOrEqual(1)
          expect(s.row).toBeLessThanOrEqual(rows)
        }
      })

      it('has each of the 26 letters once, in order', () => {
        const letters = layout.slots.filter((s) => s.kind === 'letter').map((s) => s.letter)
        expect(letters).toEqual(LETTERS)
      })

      it('has four predictions, Space, Delete, Back, More and Speak once each', () => {
        const kinds = layout.slots.map((s) => s.kind)
        expect(kinds.filter((k) => k === 'prediction')).toHaveLength(4)
        for (const kind of ['space', 'delete', 'back', 'more', 'speak']) expect(kinds.filter((k) => k === kind)).toHaveLength(1)
      })

      it('puts the predictions in the first row', () => {
        for (const s of layout.slots.filter((x) => x.kind === 'prediction')) expect(s.row).toBe(1)
      })

      it('has unique ids', () => {
        const ids = layout.slots.map((s) => s.id)
        expect(new Set(ids).size).toBe(ids.length)
      })
    })
  }

  it('wide: predictions span two columns, Speak spans two, and 35 slots cover the 40 cells', () => {
    const layout = spellLayout(10)
    expect(layout.slots.filter((s) => s.kind === 'prediction').every((s) => s.span === 2)).toBe(true)
    expect(layout.slots.find((s) => s.kind === 'speak')?.span).toBe(2)
    expect(layout.slots).toHaveLength(4 + 2 + 26 + 3)
  })

  it('wide: row 1 is four predictions, Delete, Back; the last row is U to Z, Space, More, Speak', () => {
    const layout = spellLayout(10)
    const row = (n: number): string[] => layout.slots.filter((s) => s.row === n).map((s) => s.letter ?? s.kind)
    expect(row(1)).toEqual(['prediction', 'prediction', 'prediction', 'prediction', 'delete', 'back'])
    expect(row(2)).toEqual('ABCDEFGHIJ'.split(''))
    expect(row(3)).toEqual('KLMNOPQRST'.split(''))
    expect(row(4)).toEqual([...'UVWXYZ'.split(''), 'space', 'more', 'speak'])
  })

  it('narrow: 35 one column slots, with More in the first row and Speak last', () => {
    const layout = spellLayout(7)
    expect(layout.slots).toHaveLength(35)
    expect(layout.slots.every((s) => s.span === 1)).toBe(true)
    const row = (n: number): string[] => layout.slots.filter((s) => s.row === n).map((s) => s.letter ?? s.kind)
    expect(row(1)).toEqual(['prediction', 'prediction', 'prediction', 'prediction', 'delete', 'back', 'more'])
    expect(row(5)).toEqual([...'VWXYZ'.split(''), 'space', 'speak'])
  })

  it('picks the wide layout from 10 columns and the narrow one below', () => {
    expect(spellLayout(10).columns).toBe(10)
    expect(spellLayout(12).columns).toBe(10)
    expect(spellLayout(9).columns).toBe(7)
    expect(spellLayout(7).columns).toBe(7)
  })

  it('picks the layout from the window width: wide from 1280', () => {
    expect(spellLayoutForWidth(1920).columns).toBe(10)
    expect(spellLayoutForWidth(1366).columns).toBe(10)
    expect(spellLayoutForWidth(1280).columns).toBe(10)
    expect(spellLayoutForWidth(1279).columns).toBe(7)
    expect(spellLayoutForWidth(1024).columns).toBe(7)
  })

  it('keeps every key 120 px or more at the supported sizes', () => {
    // [width, height, pad, gap, bar] from the densities. Cells are (space - gaps) / count.
    const cases: [number, number, number, number, number][] = [
      [1366, 768, 12, 12, 64],
      [1920, 1080, 32, 16, 80],
      [1366, 657, 8, 8, 56],
      [1024, 768, 12, 12, 64],
      [1024, 720, 8, 8, 56],
    ]
    for (const [w, h, pad, gap, bar] of cases) {
      const l = spellLayoutForWidth(w)
      const cellW = (w - 2 * pad - (l.columns - 1) * gap) / l.columns
      const cellH = (h - 2 * pad - bar - gap - (l.rows - 1) * gap) / l.rows
      expect(cellW, `${w}x${h} width`).toBeGreaterThanOrEqual(120)
      expect(cellH, `${w}x${h} height`).toBeGreaterThanOrEqual(120)
    }
  })

  it('has the symbols behind More', () => {
    expect(SYMBOL_KEYS.map((k) => k.label)).toEqual(['?', '.', ',', '!'])
    expect(SYMBOL_KEYS.map((k) => k.append)).toEqual(['? ', '. ', ', ', '! '])
  })
})
