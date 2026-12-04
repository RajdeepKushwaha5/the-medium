import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EngineFrame, EngineSnapshot } from './inputEngine.ts'
import { useDebugSnapshot } from './useDebug.ts'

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
    getSnapshot: vi.fn(() => ({
      source: 'camera',
      status: 'running',
      error: null,
      delegate: 'GPU',
      mode: 'dwell',
      hoveredTileId: null,
      scanTileId: null,
      faceWarning: false,
      emergency: false,
      calibrated: true,
    })),
  }
})

vi.mock('./inputEngine.ts', () => ({ engine: { onFrame: fake.onFrame, getSnapshot: fake.getSnapshot } }))

function frame(fps = 30): EngineFrame {
  return {
    px: 0,
    py: 0,
    progress: 0,
    emergencyProgress: 0,
    frozen: false,
    fps,
    raw: { yaw: 1, pitch: 2, blinkLeft: 0, blinkRight: 0, faceLost: false, timestampMs: 1 },
  }
}

function emit(f: EngineFrame): void {
  act(() => {
    for (const fn of [...fake.listeners]) fn(f)
  })
}

let latest: ReturnType<typeof useDebugSnapshot> = null
function Probe({ enabled }: { enabled: boolean }): null {
  latest = useDebugSnapshot(enabled)
  return null
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance'] })
  fake.listeners.clear()
  fake.onFrame.mockClear()
  fake.getSnapshot.mockClear()
  latest = null
})
afterEach(() => {
  vi.useRealTimers()
})

describe('useDebugSnapshot (R23.2, R23.3)', () => {
  it('subscribes to nothing and returns null while disabled', () => {
    render(<Probe enabled={false} />)
    expect(fake.onFrame).not.toHaveBeenCalled()
    expect(fake.getSnapshot).not.toHaveBeenCalled()
    expect(latest).toBeNull()
  })

  it('subscribes to frames when enabled and shows the engine state at once', () => {
    render(<Probe enabled />)
    expect(fake.onFrame).toHaveBeenCalledTimes(1)
    expect(latest).toMatchObject({ source: 'camera', fps: 0, yaw: '-', calibrated: 'yes' })
  })

  it('formats the numbers of a frame', () => {
    render(<Probe enabled />)
    emit(frame())
    expect(latest).toMatchObject({ fps: 30, yaw: '1.0', pitch: '2.0', face: 'ok' })
  })

  it('updates at most every 200 ms', () => {
    render(<Probe enabled />)
    emit(frame(30))
    emit(frame(31))
    expect(latest?.fps).toBe(30)
    vi.advanceTimersByTime(199)
    emit(frame(32))
    expect(latest?.fps).toBe(30)
    vi.advanceTimersByTime(1)
    emit(frame(33))
    expect(latest?.fps).toBe(33)
  })

  it('marks fps low only after it has stayed under 24 for more than two seconds', () => {
    render(<Probe enabled />)
    emit(frame(20))
    expect(latest?.fpsLow).toBe(false)
    vi.advanceTimersByTime(1900)
    emit(frame(20))
    expect(latest?.fpsLow).toBe(false)
    vi.advanceTimersByTime(300)
    emit(frame(20))
    expect(latest?.fpsLow).toBe(true)
    vi.advanceTimersByTime(300)
    emit(frame(30))
    expect(latest?.fpsLow).toBe(false)
  })

  it('unsubscribes and returns null when switched off', () => {
    const { rerender } = render(<Probe enabled />)
    expect(fake.listeners.size).toBe(1)
    rerender(<Probe enabled={false} />)
    expect(fake.listeners.size).toBe(0)
    expect(latest).toBeNull()
  })

  it('unsubscribes when unmounted', () => {
    const { unmount } = render(<Probe enabled />)
    unmount()
    expect(fake.listeners.size).toBe(0)
  })

  it('starts the low fps count again after being switched off and on', () => {
    const { rerender } = render(<Probe enabled />)
    emit(frame(10))
    vi.advanceTimersByTime(3000)
    rerender(<Probe enabled={false} />)
    rerender(<Probe enabled />)
    emit(frame(10))
    expect(latest?.fpsLow).toBe(false)
  })
})

// Keeps the type import used by the mocked engine shape above.
export type { EngineSnapshot }
