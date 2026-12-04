/**
 * The key grid of the letter board (board-ui design.md section 5.6). Pure data: where each key
 * goes in the grid. Wide windows get 10 columns by 4 rows, narrower ones 7 columns by 5 rows, so
 * every key stays at least 120 px and the board never scrolls.
 */
export type SlotKind = 'prediction' | 'letter' | 'space' | 'delete' | 'back' | 'more' | 'speak'

export interface Slot {
  /** Stable id: `predict-0`, `key-A`, `key-space`, ... */
  id: string
  kind: SlotKind
  /** For a letter: the capital. For a prediction: its position, 0 to 3. */
  letter?: string
  index?: number
  /** 1 based grid column and row, and how many columns it covers. */
  col: number
  row: number
  span: number
}

export interface SpellLayout {
  columns: number
  rows: number
  slots: Slot[]
}

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
export const PREDICTION_SLOTS = 4
/** From this window width the wide layout is used. */
export const WIDE_MIN_WIDTH = 1280

export const WIDE_COLUMNS = 10
export const WIDE_ROWS = 4
export const NARROW_COLUMNS = 7
export const NARROW_ROWS = 5

/** Fills grid cells left to right, row by row, from the given kinds in order. */
class Builder {
  readonly slots: Slot[] = []
  private col = 1
  private row = 1
  constructor(private readonly columns: number) {}

  add(slot: Omit<Slot, 'col' | 'row' | 'span'>, span = 1): void {
    if (this.col + span - 1 > this.columns) {
      this.col = 1
      this.row += 1
    }
    this.slots.push({ ...slot, col: this.col, row: this.row, span })
    this.col += span
  }

  newRow(): void {
    if (this.col !== 1) {
      this.col = 1
      this.row += 1
    }
  }
}

function letter(l: string): Omit<Slot, 'col' | 'row' | 'span'> {
  return { id: `key-${l}`, kind: 'letter', letter: l }
}

/** 10 columns by 4 rows: predictions, Delete, Back; A to T; U to Z, Space, More, Speak. */
function wide(): SpellLayout {
  const b = new Builder(WIDE_COLUMNS)
  for (let i = 0; i < PREDICTION_SLOTS; i += 1) b.add({ id: `predict-${i}`, kind: 'prediction', index: i }, 2)
  b.add({ id: 'key-delete', kind: 'delete' })
  b.add({ id: 'key-back', kind: 'back' })
  for (const l of LETTERS.slice(0, 20)) b.add(letter(l))
  for (const l of LETTERS.slice(20)) b.add(letter(l))
  b.add({ id: 'key-space', kind: 'space' })
  b.add({ id: 'key-more', kind: 'more' })
  b.add({ id: 'key-speak', kind: 'speak' }, 2)
  return { columns: WIDE_COLUMNS, rows: WIDE_ROWS, slots: b.slots }
}

/** 7 columns by 5 rows: predictions, Delete, Back, More; A to U; V to Z, Space, Speak. */
function narrow(): SpellLayout {
  const b = new Builder(NARROW_COLUMNS)
  for (let i = 0; i < PREDICTION_SLOTS; i += 1) b.add({ id: `predict-${i}`, kind: 'prediction', index: i })
  b.add({ id: 'key-delete', kind: 'delete' })
  b.add({ id: 'key-back', kind: 'back' })
  b.add({ id: 'key-more', kind: 'more' })
  for (const l of LETTERS.slice(0, 21)) b.add(letter(l))
  for (const l of LETTERS.slice(21)) b.add(letter(l))
  b.add({ id: 'key-space', kind: 'space' })
  b.add({ id: 'key-speak', kind: 'speak' })
  return { columns: NARROW_COLUMNS, rows: NARROW_ROWS, slots: b.slots }
}

/** The layout for a number of columns: 10 or more gives the wide one, fewer the narrow one. */
export function spellLayout(columns: number): SpellLayout {
  return columns >= WIDE_COLUMNS ? wide() : narrow()
}

/** The layout for a window width. */
export function spellLayoutForWidth(width: number): SpellLayout {
  return spellLayout(width >= WIDE_MIN_WIDTH ? WIDE_COLUMNS : NARROW_COLUMNS)
}

/** The keys on the symbols page, behind More (R11.5). */
export const SYMBOL_KEYS = [
  { id: 'sym-question', label: '?', append: '? ' },
  { id: 'sym-period', label: '.', append: '. ' },
  { id: 'sym-comma', label: ',', append: ', ' },
  { id: 'sym-exclaim', label: '!', append: '! ' },
] as const
