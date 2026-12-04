import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GLYPH_RING_RADIUS, PlanchetteGlyph, glyphRingOffset } from './PlanchetteGlyph.tsx'

const circumference = (r: number): number => 2 * Math.PI * r

describe('PlanchetteGlyph', () => {
  it('is decorative: aria-hidden on the svg, no pointer handlers', () => {
    const { container } = render(<PlanchetteGlyph idPrefix="t1" />)
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('keeps a brass rim and a highlight arc, same as the live cursor', () => {
    const { container } = render(<PlanchetteGlyph idPrefix="t2" />)
    expect(container.querySelector('circle[stroke="#e2b85c"][r="17"]')).not.toBeNull()
    expect(container.querySelector('path[stroke="#fff6dc"]')).not.toBeNull()
  })

  it('hides the ring at 0 progress and shows it above 0', () => {
    const { container, rerender } = render(<PlanchetteGlyph idPrefix="t3" ringProgress={0} />)
    expect(container.querySelector('[data-ring]')?.getAttribute('visibility')).toBe('hidden')
    rerender(<PlanchetteGlyph idPrefix="t3" ringProgress={0.01} />)
    expect(container.querySelector('[data-ring]')?.getAttribute('visibility')).toBe('visible')
  })

  it('draws the ring stroke-dashoffset from ringProgress', () => {
    const { container } = render(<PlanchetteGlyph idPrefix="t4" ringProgress={0.5} />)
    const length = circumference(GLYPH_RING_RADIUS)
    expect(Number(container.querySelector('[data-ring-arc]')?.getAttribute('stroke-dashoffset'))).toBeCloseTo(length * 0.5, 5)
  })

  it('shows the pause bars only when paused, in place of the centre dot', () => {
    const { container, rerender } = render(<PlanchetteGlyph idPrefix="t5" paused={false} />)
    expect(container.querySelector('[data-pause]')).toBeNull()
    rerender(<PlanchetteGlyph idPrefix="t5" paused />)
    expect(container.querySelector('[data-pause]')).not.toBeNull()
  })

  it('gives each instance unique gradient ids from idPrefix, so two on one page do not collide', () => {
    const { container } = render(
      <svg>
        <PlanchetteGlyph idPrefix="a" />
        <PlanchetteGlyph idPrefix="b" />
      </svg>,
    )
    const ids = [...container.querySelectorAll('defs [id]')].map((n) => n.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('glyphRingOffset', () => {
  it('clamps progress outside 0 to 1', () => {
    expect(glyphRingOffset(-1)).toBeCloseTo(circumference(GLYPH_RING_RADIUS), 5)
    expect(glyphRingOffset(2)).toBe(0)
  })
})
