import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EngineFrame } from '@/input/inputEngine.ts'
import { DebugOverlay } from './DebugOverlay.tsx'

const fake = vi.hoisted(() => {
  const listeners = new Set<(f: unknown) => void>()
  return {
    listeners,
    onFrame: vi.fn((fn: (f: unknown) => void) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    }),
    getSnapshot: () => ({
      source: 'camera',
      status: 'running',
      error: null,
      delegate: 'CPU',
      mode: 'longBlink',
      hoveredTileId: 'need-water',
      scanTileId: null,
      faceWarning: false,
      emergency: false,
      calibrated: false,
    }),
  }
})

vi.mock('@/input/inputEngine.ts', () => ({ engine: { onFrame: fake.onFrame, getSnapshot: fake.getSnapshot } }))

function frame(fps: number): EngineFrame {
  return {
    px: 0,
    py: 0,
    progress: 0,
    emergencyProgress: 0,
    frozen: false,
    fps,
    raw: { yaw: -4.04, pitch: 5.5, blinkLeft: 0.2, blinkRight: 0.3, faceLost: false, timestampMs: 1 },
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance'] })
  fake.listeners.clear()
  fake.onFrame.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('DebugOverlay (R9, R23.2)', () => {
  it('is absent from the DOM and subscribes to nothing while the debug setting is off', () => {
    const { container } = render(<DebugOverlay visible={false} />)
    expect(container.innerHTML).toBe('')
    expect(document.querySelector('[data-debug]')).toBeNull()
    expect(fake.onFrame).not.toHaveBeenCalled()
  })

  it('shows every row from the snapshot when on', () => {
    render(<DebugOverlay visible />)
    act(() => {
      for (const fn of fake.listeners) fn(frame(30))
    })
    const row = (name: string): string | null | undefined => document.querySelector(`[data-debug-row="${name}"]`)?.textContent
    expect(document.querySelector('[data-debug]')).not.toBeNull()
    expect(row('source')).toBe('camera')
    expect(row('delegate')).toBe('CPU')
    expect(row('fps')).toBe('30')
    expect(row('mode')).toBe('longBlink')
    expect(row('yaw')).toBe('-4.0')
    expect(row('pitch')).toBe('5.5')
    expect(row('blink L')).toBe('0.20')
    expect(row('blink R')).toBe('0.30')
    expect(row('face')).toBe('ok')
    expect(row('hover')).toBe('need-water')
    expect(row('calibrated')).toBe('defaults')
  })

  it('shows LOW in danger style after fps has been under 24 for more than two seconds', () => {
    render(<DebugOverlay visible />)
    act(() => {
      for (const fn of fake.listeners) fn(frame(15))
    })
    expect(document.querySelector('[data-debug-row="fps"]')?.textContent).toBe('15')
    vi.advanceTimersByTime(2300)
    act(() => {
      for (const fn of fake.listeners) fn(frame(15))
    })
    const fps = document.querySelector('[data-debug-row="fps"]')
    expect(fps?.textContent).toBe('15 LOW')
    expect(fps?.className).toContain('text-danger')
  })

  it('disappears again when the setting is switched off', () => {
    const { rerender } = render(<DebugOverlay visible />)
    expect(document.querySelector('[data-debug]')).not.toBeNull()
    rerender(<DebugOverlay visible={false} />)
    expect(document.querySelector('[data-debug]')).toBeNull()
    expect(fake.listeners.size).toBe(0)
  })

  it('lets pointer events through so it cannot be chosen by accident', () => {
    render(<DebugOverlay visible />)
    expect(document.querySelector('[data-debug]')?.className).toContain('pointer-events-none')
  })
})
