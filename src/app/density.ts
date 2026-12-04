import { useEffect, useState } from 'react'

/**
 * Board density (board-ui design.md section 5.1). The viewport decides the paddings, gaps and
 * heights so every board state fits with no scrolling and every target stays at 120 px or more.
 */
export type BoardDensity = 'roomy' | 'compact' | 'large'
export type Density = BoardDensity | 'tooSmall'

/** Height from which the roomy density is used. */
export const ROOMY_MIN_HEIGHT = 740
/** Smallest supported height for windows 1280 px wide or more: five 120 px rail tiles, four 8 px gaps, two 8 px pads. */
export const WIDE_MIN_HEIGHT = 648
/** Smallest supported size for windows under 1280 px wide: the 7 x 5 letter grid needs 712 px, plus a margin. */
export const NARROW_MIN_WIDTH = 1024
export const NARROW_MIN_HEIGHT = 720
/** Width at which the wide minimum applies. */
export const WIDE_MIN_WIDTH = 1280
/** The large density needs both of these. */
export const LARGE_MIN_WIDTH = 1600
export const LARGE_MIN_HEIGHT = 1000

export function densityFor(width: number, height: number): Density {
  const wide = width >= WIDE_MIN_WIDTH
  if (wide ? height < WIDE_MIN_HEIGHT : width < NARROW_MIN_WIDTH || height < NARROW_MIN_HEIGHT) return 'tooSmall'
  if (width >= LARGE_MIN_WIDTH && height >= LARGE_MIN_HEIGHT) return 'large'
  return height >= ROOMY_MIN_HEIGHT ? 'roomy' : 'compact'
}

export interface DensityMetrics {
  /** Outer padding, px. */
  pad: number
  /** Gap between tiles, px. */
  gap: number
  /** Height of the "They said" strip, px. */
  stripHeight: number
  /** Height of the history strip, px. */
  historyHeight: number
  /** Width of one rail column, px. Never under 120. */
  railColumn: number
  /** Height of the letter board message bar, px. */
  barHeight: number
}

export const DENSITY_METRICS: Record<BoardDensity, DensityMetrics> = {
  roomy: { pad: 12, gap: 12, stripHeight: 120, historyHeight: 96, railColumn: 132, barHeight: 64 },
  compact: { pad: 8, gap: 8, stripHeight: 112, historyHeight: 80, railColumn: 120, barHeight: 56 },
  large: { pad: 32, gap: 16, stripHeight: 160, historyHeight: 136, railColumn: 168, barHeight: 80 },
}

/** The CSS variables the board layout reads. */
export function densityVariables(density: BoardDensity): Record<string, string> {
  const m = DENSITY_METRICS[density]
  return {
    '--pad': `${m.pad}px`,
    '--gap': `${m.gap}px`,
    '--strip-h': `${m.stripHeight}px`,
    '--history-h': `${m.historyHeight}px`,
    '--rail-col': `${m.railColumn}px`,
    '--bar-h': `${m.barHeight}px`,
  }
}

/** Writes the density variables and a `data-density` attribute on an element (the document root by default). */
export function applyDensity(density: Density, root: HTMLElement = document.documentElement): void {
  root.dataset['density'] = density
  if (density === 'tooSmall') return
  for (const [name, value] of Object.entries(densityVariables(density))) root.style.setProperty(name, value)
}

export interface ViewportSize {
  width: number
  height: number
}

/** The window size, kept current on resize. */
export function useViewportSize(): ViewportSize {
  const [size, setSize] = useState<ViewportSize>(() => ({ width: window.innerWidth, height: window.innerHeight }))
  useEffect(() => {
    const update = (): void => {
      setSize((current) =>
        current.width === window.innerWidth && current.height === window.innerHeight
          ? current
          : { width: window.innerWidth, height: window.innerHeight },
      )
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return size
}

/** The density for the current window. Reads only: it does not touch the document. */
export function useDensityValue(): Density {
  const { width, height } = useViewportSize()
  return densityFor(width, height)
}

/** Follows the window size, keeps the CSS variables current, and returns the density. */
export function useDensity(): Density {
  const density = useDensityValue()
  useEffect(() => {
    applyDensity(density)
  }, [density])
  return density
}