import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Icon, ICON_NAMES, type IconName } from './icons.tsx'

// Design section 9 and task 6: these 24 icons, plus stop for the Stop tile (task 19).
const DESIGN_NAMES = [
  'pain', 'water', 'toilet', 'move', 'hot', 'cold', 'yes', 'no', 'wait',
  'replies', 'needs', 'spell', 'again', 'help',
  'mic', 'mic-off', 'type', 'cloud', 'cloud-off', 'fullscreen', 'settings',
  'check', 'pause', 'warning', 'stop',
]

describe('icons (R10.2)', () => {
  it('has the icons from the design, once each', () => {
    expect([...ICON_NAMES].sort()).toEqual([...DESIGN_NAMES].sort())
    expect(new Set(ICON_NAMES).size).toBe(25)
  })

  for (const name of DESIGN_NAMES) {
    it(`${name} is a decorative svg with no title and no text`, () => {
      const { container } = render(<Icon name={name as IconName} />)
      const svg = container.querySelector('svg')
      expect(svg).not.toBeNull()
      expect(svg?.getAttribute('aria-hidden')).toBe('true')
      expect(svg?.getAttribute('focusable')).toBe('false')
      expect(svg?.querySelector('title')).toBeNull()
      expect(svg?.textContent).toBe('')
      expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24')
      expect(svg?.getAttribute('stroke')).toBe('currentColor')
      expect(svg?.getAttribute('stroke-width')).toBe('2')
      expect(svg?.querySelectorAll('path, circle, rect').length).toBeGreaterThan(0)
      expect(svg?.getAttribute('data-icon')).toBe(name)
    })
  }

  it('is 24 px by default and takes a size and a class', () => {
    const { container } = render(<Icon name="water" />)
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('24')
    const big = render(<Icon name="water" size={56} className="x" />)
    const svg = big.container.querySelector('svg')
    expect(svg?.getAttribute('width')).toBe('56')
    expect(svg?.getAttribute('height')).toBe('56')
    expect(svg?.getAttribute('class')).toBe('x')
  })

  it('is invisible to the accessibility tree inside a named button', () => {
    const { getByRole } = render(
      <button type="button">
        <Icon name="water" />
        Water
      </button>,
    )
    expect(getByRole('button', { name: 'Water' })).toBeTruthy()
  })
})
