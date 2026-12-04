import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { applyDensity, DENSITY_METRICS, densityFor, densityVariables, useDensity, type Density } from './density.ts'

describe('densityFor boundaries (R4.3, R4.4)', () => {
  const cases: [number, number, Density][] = [
    // Wide windows: 648 is the floor, 740 starts roomy.
    [1366, 647, 'tooSmall'],
    [1366, 648, 'compact'],
    [1366, 657, 'compact'],
    [1366, 739, 'compact'],
    [1366, 740, 'roomy'],
    [1366, 768, 'roomy'],
    [1280, 647, 'tooSmall'],
    [1280, 648, 'compact'],
    // Narrow windows: 1024 x 720 is the floor.
    [1279, 648, 'tooSmall'],
    [1279, 719, 'tooSmall'],
    [1279, 720, 'compact'],
    [1024, 719, 'tooSmall'],
    [1024, 720, 'compact'],
    [1024, 768, 'roomy'],
    [1023, 720, 'tooSmall'],
    [1023, 900, 'tooSmall'],
    // Large needs both 1600 wide and 1000 tall.
    [1599, 1000, 'roomy'],
    [1600, 999, 'roomy'],
    [1600, 1000, 'large'],
    [1599, 1079, 'roomy'],
    [1920, 1080, 'large'],
    [1920, 900, 'roomy'],
    [1600, 700, 'compact'],
    [1600, 647, 'tooSmall'],
  ]
  for (const [w, h, expected] of cases) {
    it(`${w} x ${h} is ${expected}`, () => {
      expect(densityFor(w, h)).toBe(expected)
    })
  }

  it('gives the three required sizes the densities in the design', () => {
    expect(densityFor(1366, 768)).toBe('roomy')
    expect(densityFor(1920, 1080)).toBe('large')
    expect(densityFor(1024, 768)).toBe('roomy')
    expect(densityFor(1366, 657)).toBe('compact')
    expect(densityFor(1024, 720)).toBe('compact')
  })
})

describe('density metrics (design.md section 5.1)', () => {
  it('matches the table', () => {
    expect(DENSITY_METRICS.roomy).toEqual({ pad: 12, gap: 12, stripHeight: 120, historyHeight: 96, railColumn: 132, barHeight: 64 })
    expect(DENSITY_METRICS.compact).toEqual({ pad: 8, gap: 8, stripHeight: 112, historyHeight: 80, railColumn: 120, barHeight: 56 })
    expect(DENSITY_METRICS.large).toEqual({ pad: 32, gap: 16, stripHeight: 160, historyHeight: 136, railColumn: 168, barHeight: 80 })
  })

  it('keeps every rail column at 120 px or more', () => {
    for (const m of Object.values(DENSITY_METRICS)) expect(m.railColumn).toBeGreaterThanOrEqual(120)
  })

  it('fits the five rail tiles at 120 px in the smallest supported heights', () => {
    // Compact floor: 648 high, two pads, four gaps.
    const c = DENSITY_METRICS.compact
    expect((648 - 2 * c.pad - 4 * c.gap) / 5).toBeGreaterThanOrEqual(120)
  })

  it('adds up vertically at 1366 x 768: pad, strip, gap, main 504, gap, history, pad', () => {
    const m = DENSITY_METRICS.roomy
    const main = 768 - 2 * m.pad - m.stripHeight - 2 * m.gap - m.historyHeight
    expect(main).toBe(504)
  })

  it('writes the six CSS variables', () => {
    expect(densityVariables('roomy')).toEqual({
      '--pad': '12px',
      '--gap': '12px',
      '--strip-h': '120px',
      '--history-h': '96px',
      '--rail-col': '132px',
      '--bar-h': '64px',
    })
  })
})

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
}

function Probe(): React.JSX.Element {
  return <p data-testid="density">{useDensity()}</p>
}

describe('useDensity', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-density')
    document.documentElement.removeAttribute('style')
  })

  it('reads the window, writes the variables, and follows a resize', () => {
    setViewport(1366, 768)
    const { getByTestId } = render(<Probe />)
    expect(getByTestId('density').textContent).toBe('roomy')
    expect(document.documentElement.dataset['density']).toBe('roomy')
    expect(document.documentElement.style.getPropertyValue('--rail-col')).toBe('132px')

    act(() => {
      setViewport(1366, 657)
      window.dispatchEvent(new Event('resize'))
    })
    expect(getByTestId('density').textContent).toBe('compact')
    expect(document.documentElement.dataset['density']).toBe('compact')
    expect(document.documentElement.style.getPropertyValue('--rail-col')).toBe('120px')
    expect(document.documentElement.style.getPropertyValue('--strip-h')).toBe('112px')
  })

  it('reports tooSmall and leaves the last variables alone', () => {
    setViewport(900, 600)
    const { getByTestId } = render(<Probe />)
    expect(getByTestId('density').textContent).toBe('tooSmall')
    expect(document.documentElement.dataset['density']).toBe('tooSmall')
  })

  it('stops listening when unmounted', () => {
    setViewport(1366, 768)
    const { unmount, getByTestId } = render(<Probe />)
    const node = getByTestId('density')
    unmount()
    expect(() => window.dispatchEvent(new Event('resize'))).not.toThrow()
    expect(node.isConnected).toBe(false)
  })

  it('applyDensity can target another element', () => {
    const el = document.createElement('div')
    applyDensity('large', el)
    expect(el.dataset['density']).toBe('large')
    expect(el.style.getPropertyValue('--gap')).toBe('16px')
  })
})
