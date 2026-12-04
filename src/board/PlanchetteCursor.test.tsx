import { act, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EngineFrame } from '@/input/inputEngine.ts'
import { ALARM_RADIUS, CURSOR_HEIGHT, CURSOR_WIDTH, FROZEN_OPACITY, HOT_X, HOT_Y, LARGE_SCALE, PlanchetteCursor, RING_RADIUS, ringOffset } from './PlanchetteCursor.tsx'

const fake = vi.hoisted(() => ({
  listeners: new Set<(f: unknown) => void>(),
  snapshot: { source: 'camera' as 'camera' | 'mouse' | null, mode: 'dwell' as string },
  density: 'roomy' as string,
}))

vi.mock('@/input/inputEngine.ts', () => ({
  engine: {
    onFrame: (fn: (f: unknown) => void) => {
      fake.listeners.add(fn)
      return () => fake.listeners.delete(fn)
    },
  },
}))
vi.mock('@/input/useEngine.ts', () => ({ useEngineSnapshot: () => fake.snapshot }))
vi.mock('@/app/density.ts', () => ({ useDensityValue: () => fake.density }))

function frame(over: Partial<EngineFrame> = {}): EngineFrame {
  return { px: 300, py: 200, progress: 0, emergencyProgress: 0, frozen: false, raw: null, fps: 30, ...over }
}

function feed(f: EngineFrame): void {
  act(() => {
    for (const fn of [...fake.listeners]) fn(f)
  })
}

const circumference = (r: number): number => 2 * Math.PI * r

function cursor(): HTMLElement {
  const el = document.querySelector<HTMLElement>('[data-cursor]')
  if (!el) throw new Error('no cursor')
  return el
}
const arc = (): Element | null => document.querySelector('[data-ring-arc]')
const alarmArc = (): Element | null => document.querySelector('[data-alarm-arc]')

beforeEach(() => {
  fake.listeners.clear()
  fake.snapshot = { source: 'camera', mode: 'dwell' }
  fake.density = 'roomy'
})

describe('progress ring (R14.2)', () => {
  it('is empty at 0, a quarter full at 0.25, and full at 1', () => {
    render(<PlanchetteCursor />)
    const length = circumference(RING_RADIUS)
    feed(frame({ progress: 0 }))
    expect(Number(arc()?.getAttribute('stroke-dashoffset'))).toBeCloseTo(length, 5)
    feed(frame({ progress: 0.25 }))
    expect(Number(arc()?.getAttribute('stroke-dashoffset'))).toBeCloseTo(length * 0.75, 5)
    feed(frame({ progress: 1 }))
    expect(Number(arc()?.getAttribute('stroke-dashoffset'))).toBeCloseTo(0, 5)
  })

  it('is not drawn at 0 and is drawn from the first frame of progress', () => {
    render(<PlanchetteCursor />)
    const ring = document.querySelector('[data-ring]')
    feed(frame({ progress: 0 }))
    expect(ring?.getAttribute('visibility')).toBe('hidden')
    feed(frame({ progress: 0.01 }))
    expect(ring?.getAttribute('visibility')).toBe('visible')
    feed(frame({ progress: 0 }))
    expect(ring?.getAttribute('visibility')).toBe('hidden')
  })

  it('draws a glow ring over a wood-950 underlay, 6 px over 10 px', () => {
    render(<PlanchetteCursor />)
    const circles = document.querySelectorAll('[data-ring] circle')
    expect(circles).toHaveLength(2)
    expect(circles[0]?.getAttribute('stroke')).toBe('#0a0502')
    expect(circles[0]?.getAttribute('stroke-width')).toBe('10')
    expect(circles[1]?.getAttribute('stroke')).toBe('#ffd27a')
    expect(circles[1]?.getAttribute('stroke-width')).toBe('6')
    expect(circles[1]?.getAttribute('r')).toBe('30')
  })

  it('clamps progress outside 0 to 1', () => {
    expect(ringOffset(-1)).toBeCloseTo(circumference(RING_RADIUS), 5)
    expect(ringOffset(2)).toBe(0)
  })
})

describe('emergency ring (R14.4)', () => {
  it('is independent of the selection ring', () => {
    render(<PlanchetteCursor />)
    const length = circumference(ALARM_RADIUS)
    feed(frame({ progress: 0.5, emergencyProgress: 0 }))
    expect(document.querySelector('[data-alarm-ring]')?.getAttribute('visibility')).toBe('hidden')
    expect(document.querySelector('[data-ring]')?.getAttribute('visibility')).toBe('visible')
    feed(frame({ progress: 0, emergencyProgress: 0.5 }))
    expect(document.querySelector('[data-alarm-ring]')?.getAttribute('visibility')).toBe('visible')
    expect(document.querySelector('[data-ring]')?.getAttribute('visibility')).toBe('hidden')
    expect(Number(alarmArc()?.getAttribute('stroke-dashoffset'))).toBeCloseTo(length * 0.5, 5)
    expect(alarmArc()?.getAttribute('stroke')).toBe('#ff5f52')
  })
})

describe('position and frozen state (R14.1, R14.5)', () => {
  it('puts the glass window on the pointer by moving a transform', () => {
    render(<PlanchetteCursor />)
    feed(frame({ px: 300, py: 200 }))
    expect(cursor().style.transform).toBe(`translate3d(${300 - HOT_X}px, ${200 - HOT_Y}px, 0)`)
  })

  it('is 92 by 108 px on roomy and compact screens', () => {
    render(<PlanchetteCursor />)
    expect(cursor().style.width).toBe(`${CURSOR_WIDTH}px`)
    expect(cursor().style.height).toBe(`${CURSOR_HEIGHT}px`)
  })

  it('is 120 by 140 px on large screens, and keeps the window on the pointer', () => {
    fake.density = 'large'
    render(<PlanchetteCursor />)
    expect(Math.round(Number.parseFloat(cursor().style.width))).toBe(120)
    expect(Math.round(Number.parseFloat(cursor().style.height))).toBe(140)
    feed(frame({ px: 600, py: 400 }))
    const x = 600 - HOT_X * LARGE_SCALE
    const y = 400 - HOT_Y * LARGE_SCALE
    expect(cursor().style.transform).toBe(`translate3d(${x}px, ${y}px, 0)`)
  })

  it('dims to 45 percent and shows the pause bars when the face is lost', () => {
    render(<PlanchetteCursor />)
    feed(frame({ frozen: false }))
    expect(cursor().style.opacity).toBe('1')
    expect(document.querySelector('[data-pause]')?.getAttribute('visibility')).toBe('hidden')
    feed(frame({ frozen: true }))
    expect(cursor().style.opacity).toBe(String(FROZEN_OPACITY))
    expect(FROZEN_OPACITY).toBe(0.45)
    expect(document.querySelector('[data-pause]')?.getAttribute('visibility')).toBe('visible')
    feed(frame({ frozen: false }))
    expect(cursor().style.opacity).toBe('1')
  })

  it('fades through a class that reduced motion switches off', () => {
    render(<PlanchetteCursor />)
    expect(cursor().className).toContain('cursor-fade')
    expect(cursor().getAttribute('style')).not.toContain('transition')
  })
})

describe('when it is shown (R14.6)', () => {
  it('is shown for the mouse path, where dwell needs the ring', () => {
    fake.snapshot = { source: 'mouse', mode: 'dwell' }
    render(<PlanchetteCursor />)
    expect(document.querySelector('[data-cursor]')).not.toBeNull()
  })

  it('is hidden with no input source', () => {
    fake.snapshot = { source: null, mode: 'dwell' }
    render(<PlanchetteCursor />)
    expect(document.querySelector('[data-cursor]')).toBeNull()
  })

  it('is hidden for switch scanning, which moves a highlight', () => {
    fake.snapshot = { source: 'camera', mode: 'switch' }
    render(<PlanchetteCursor />)
    expect(document.querySelector('[data-cursor]')).toBeNull()
  })

  it('is decorative and never takes pointer events', () => {
    render(<PlanchetteCursor />)
    expect(cursor().getAttribute('aria-hidden')).toBe('true')
    expect(cursor().className).toContain('pointer-events-none')
  })

  it('stops listening to frames when removed', () => {
    const { unmount } = render(<PlanchetteCursor />)
    expect(fake.listeners.size).toBe(1)
    unmount()
    expect(fake.listeners.size).toBe(0)
  })
})

describe('the glass window is a clear lens', () => {
  it('has no opaque fill over the hotspot, so the target under it stays readable', () => {
    render(<PlanchetteCursor />)
    const atHotspot = [...document.querySelectorAll('circle')].filter(
      (c) => Number(c.getAttribute('cx')) === HOT_X && Number(c.getAttribute('cy')) === HOT_Y && Number(c.getAttribute('r')) <= 18.6,
    )
    expect(atHotspot.length).toBeGreaterThan(0)
    for (const c of atHotspot) {
      const fill = c.getAttribute('fill') ?? ''
      if (fill.startsWith('url(#pl-glass')) {
        const stops = [...document.querySelectorAll('#pl-glass stop')].map((s) => Number(s.getAttribute('stop-opacity')))
        expect(Math.max(...stops)).toBeLessThanOrEqual(0.2)
      } else {
        // A fill that is not the clear glass must be none, or the tiny centre dot.
        expect(fill === 'none' || Number(c.getAttribute('r')) < 3).toBe(true)
      }
    }
  })
  it('keeps a brass rim and a highlight arc', () => {
    render(<PlanchetteCursor />)
    expect(document.querySelector('circle[stroke="#e2b85c"][r="17"]')).not.toBeNull()
    expect(document.querySelector('path[stroke="#fff6dc"]')).not.toBeNull()
  })
})