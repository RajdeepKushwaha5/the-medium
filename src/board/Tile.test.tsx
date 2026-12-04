import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { engine, type EngineSnapshot } from '@/input/inputEngine.ts'
import { CHOSEN_MS, Tile, type TileTone } from './Tile.tsx'

const state = vi.hoisted(() => ({ hovered: null as string | null, scan: null as string | null }))

vi.mock('@/input/useEngine.ts', () => ({
  useEngineSnapshot: (): Partial<EngineSnapshot> => ({
    hoveredTileId: state.hovered,
    scanTileId: state.scan,
    source: 'camera',
    mode: 'dwell',
    emergency: false,
  }),
}))

beforeEach(() => {
  state.hovered = null
  state.scan = null
})
afterEach(() => {
  vi.useRealTimers()
})

function button(name: string): HTMLElement {
  return screen.getByRole('button', { name })
}

describe('Tile tones (R3.2)', () => {
  const tones: TileTone[] = ['plaque', 'brass', 'lit', 'danger']
  for (const tone of tones) {
    it(`renders the ${tone} tone`, () => {
      render(<Tile id="t" tone={tone} onSelect={() => undefined}>Hello</Tile>)
      expect(button('Hello').classList.contains(tone)).toBe(true)
      expect(button('Hello').classList.contains('tile')).toBe(true)
    })
  }

  it('defaults to the plaque tone', () => {
    render(<Tile id="t" onSelect={() => undefined}>Hello</Tile>)
    expect(button('Hello').classList.contains('plaque')).toBe(true)
  })

  it('is at least 120 px on each side (R4.1)', () => {
    render(<Tile id="t" onSelect={() => undefined}>Hello</Tile>)
    expect(button('Hello').className).toContain('min-h-[120px]')
    expect(button('Hello').className).toContain('min-w-[120px]')
  })

  it('registers with the head pointer through data-tile-id', () => {
    render(<Tile id="reply-0" onSelect={() => undefined}>Hello</Tile>)
    expect(button('Hello').getAttribute('data-tile-id')).toBe('reply-0')
  })
})

describe('Tile states', () => {
  it('shows the hovered state with a progress bar and candle pool', () => {
    state.hovered = 'a'
    const { container } = render(<Tile id="a" onSelect={() => undefined}>A</Tile>)
    expect(button('A').classList.contains('is-hovered')).toBe(true)
    expect(container.querySelector('.tile-dwell')).not.toBeNull()
    expect(container.querySelector('.tile-pool')).not.toBeNull()
  })

  it('is not hovered when another tile is', () => {
    state.hovered = 'b'
    render(<Tile id="a" onSelect={() => undefined}>A</Tile>)
    expect(button('A').classList.contains('is-hovered')).toBe(false)
  })

  it('shows the scanned state for switch scanning', () => {
    state.scan = 'a'
    render(<Tile id="a" onSelect={() => undefined}>A</Tile>)
    expect(button('A').classList.contains('is-scanned')).toBe(true)
    expect(button('A').classList.contains('is-hovered')).toBe(false)
  })

  it('shows the current page with a check badge and aria-current="page"', () => {
    const { container } = render(<Tile id="a" current onSelect={() => undefined}>Replies</Tile>)
    const b = button('Replies')
    expect(b.getAttribute('aria-current')).toBe('page')
    expect(b.classList.contains('is-current')).toBe(true)
    const badge = container.querySelector('.tile-badge')
    expect(badge).not.toBeNull()
    expect(badge?.getAttribute('aria-hidden')).toBe('true')
    expect(badge?.querySelector('svg[data-icon="check"]')).not.toBeNull()
  })

  it('has no badge and no aria-current when it is not the current page', () => {
    const { container } = render(<Tile id="a" onSelect={() => undefined}>Replies</Tile>)
    expect(button('Replies').hasAttribute('aria-current')).toBe(false)
    expect(container.querySelector('.tile-badge')).toBeNull()
  })

  it('renders a decorative icon above the text', () => {
    const { container } = render(<Tile id="a" icon="water" iconSize={56} onSelect={() => undefined}>Water</Tile>)
    const svg = container.querySelector('svg[data-icon="water"]')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(svg?.getAttribute('width')).toBe('56')
    expect(button('Water')).toBeTruthy()
  })

  it('uses the label as the accessible name when given', () => {
    render(<Tile id="a" label="Smart replies, on" onSelect={() => undefined}>On</Tile>)
    expect(screen.getByRole('button', { name: 'Smart replies, on' })).toBeTruthy()
  })
})

describe('Tile switch state and layout', () => {
  it('reports a switch state with aria-pressed', () => {
    const { rerender } = render(<Tile id="a" pressed onSelect={() => undefined}>Mic</Tile>)
    expect(button('Mic').getAttribute('aria-pressed')).toBe('true')
    rerender(<Tile id="a" pressed={false} onSelect={() => undefined}>Mic</Tile>)
    expect(button('Mic').getAttribute('aria-pressed')).toBe('false')
  })

  it('has no aria-pressed when it is not a switch', () => {
    render(<Tile id="a" onSelect={() => undefined}>Needs</Tile>)
    expect(button('Needs').hasAttribute('aria-pressed')).toBe(false)
  })

  it('takes a grid position through style', () => {
    render(<Tile id="a" style={{ gridColumn: '3 / span 2', gridRow: 2 }} onSelect={() => undefined}>Key</Tile>)
    expect(button('Key').style.gridColumn).toBe('3 / span 2')
    expect(button('Key').style.gridRow).toBe('2')
  })
})

describe('Tile disabled and pointer only', () => {
  it('is aria-disabled, looks disabled, and ignores clicks', () => {
    const onSelect = vi.fn()
    render(<Tile id="a" disabled onSelect={onSelect}>Speak</Tile>)
    const b = button('Speak')
    expect(b.getAttribute('aria-disabled')).toBe('true')
    expect(b.classList.contains('is-disabled')).toBe(true)
    fireEvent.click(b)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('is hidden from the head pointer and never shows hover while disabled', () => {
    state.hovered = 'a'
    render(<Tile id="a" disabled onSelect={() => undefined}>Speak</Tile>)
    expect(button('Speak').hasAttribute('data-tile-id')).toBe(false)
    expect(button('Speak').classList.contains('is-hovered')).toBe(false)
  })

  it('ignores an engine selection while disabled', () => {
    const onSelect = vi.fn()
    render(<Tile id="a" disabled onSelect={onSelect}>Speak</Tile>)
    act(() => engine.select('a', 'dwell'))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('pointerOnly has no data-tile-id but still works with the mouse (R12.2)', () => {
    const onSelect = vi.fn()
    render(<Tile id="settings" pointerOnly onSelect={onSelect}>Settings</Tile>)
    const b = button('Settings')
    expect(b.hasAttribute('data-tile-id')).toBe(false)
    fireEvent.click(b)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })
})

describe('Tile selection', () => {
  it('calls onSelect once for a click', () => {
    const onSelect = vi.fn()
    render(<Tile id="a" onSelect={onSelect}>A</Tile>)
    fireEvent.click(button('A'))
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('calls onSelect once for Enter on the focused tile', async () => {
    const onSelect = vi.fn()
    render(<Tile id="a" onSelect={onSelect}>A</Tile>)
    button('A').focus()
    await userEvent.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('calls onSelect once for Space on the focused tile', async () => {
    const onSelect = vi.fn()
    render(<Tile id="a" onSelect={onSelect}>A</Tile>)
    button('A').focus()
    await userEvent.keyboard(' ')
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('calls onSelect once when the engine selects it (dwell, blink, scan)', () => {
    const onSelect = vi.fn()
    render(<Tile id="a" onSelect={onSelect}>A</Tile>)
    act(() => engine.select('a', 'dwell'))
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('ignores engine selections for other tiles', () => {
    const onSelect = vi.fn()
    render(<Tile id="a" onSelect={onSelect}>A</Tile>)
    act(() => engine.select('b', 'dwell'))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('shows the chosen state for 600 ms and a flash ring', () => {
    vi.useFakeTimers()
    const { container } = render(<Tile id="a" onSelect={() => undefined}>A</Tile>)
    expect(CHOSEN_MS).toBe(600)
    expect(button('A').classList.contains('is-chosen')).toBe(false)
    act(() => engine.select('a', 'dwell'))
    expect(button('A').classList.contains('is-chosen')).toBe(true)
    expect(container.querySelector('.tile-flash')).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(599)
    })
    expect(button('A').classList.contains('is-chosen')).toBe(true)
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(button('A').classList.contains('is-chosen')).toBe(false)
  })

  it('restarts the 600 ms when chosen again', () => {
    vi.useFakeTimers()
    render(<Tile id="a" onSelect={() => undefined}>A</Tile>)
    act(() => engine.select('a', 'dwell'))
    act(() => {
      vi.advanceTimersByTime(400)
    })
    act(() => engine.select('a', 'dwell'))
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(button('A').classList.contains('is-chosen')).toBe(true)
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(button('A').classList.contains('is-chosen')).toBe(false)
  })

  it('stops listening to the engine when unmounted', () => {
    const onSelect = vi.fn()
    const { unmount } = render(<Tile id="a" onSelect={onSelect}>A</Tile>)
    unmount()
    act(() => engine.select('a', 'dwell'))
    expect(onSelect).not.toHaveBeenCalled()
  })
})
