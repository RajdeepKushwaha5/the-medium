/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DIAL_LABEL, Landing, NOT_MEDICAL, PRIVACY_LINE, START_SUB_LABEL } from './Landing.tsx'
import { LANDING_FACTS, type LandingFact } from './landingFacts.ts'

const css = readFileSync(resolve(process.cwd(), 'src/app/theme.css'), 'utf8')

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(selector: string): string {
  const at = css.indexOf(`${selector} {`)
  expect(at, `no rule for ${selector}`).toBeGreaterThanOrEqual(0)
  return css.slice(at, css.indexOf('}', at))
}

function px(body: string, property: string): number {
  const m = body.match(new RegExp(`(?:^|[\\s;{])${property}:\\s*(\\d+)px`))
  return m ? Number(m[1]) : 0
}

function mockReducedMotion(reduced: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: reduced && query.includes('reduce'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  })
}

const FACTS: LandingFact[] = [
  { id: 'one', text: 'A first checked figure.', sourceLabel: 'Source One', sourceUrl: 'https://example.org/one' },
  { id: 'two', text: 'A second checked figure.', sourceLabel: 'Source Two', sourceUrl: 'https://example.org/two' },
]

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(window, 'matchMedia')
})

describe('first viewport (R5.1, R5.2, R5.3)', () => {
  it('has exactly one button, named Start, with the camera sub label', () => {
    render(<Landing onStart={() => {}} facts={[]} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]?.textContent).toMatch(/^Start/)
    expect(screen.getByRole('button', { name: /^Start/ }).textContent).toContain(START_SUB_LABEL)
  })

  it('offers no mouse option: that is on the camera screen (R5.3)', () => {
    render(<Landing onStart={() => {}} />)
    expect(screen.queryByRole('button', { name: /mouse/i })).toBeNull()
  })

  it('calls onStart when Start is chosen', () => {
    const onStart = vi.fn()
    render(<Landing onStart={onStart} />)
    fireEvent.click(screen.getByRole('button', { name: /^Start/ }))
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('gives the Start button at least 320 by 120 by its class', () => {
    render(<Landing onStart={() => {}} />)
    const start = screen.getByRole('button', { name: /^Start/ })
    expect(start.className).toContain('landing-start')
    expect(px(rule('.landing-start'), 'min-width')).toBeGreaterThanOrEqual(320)
    expect(px(rule('.landing-start'), 'min-height')).toBeGreaterThanOrEqual(120)
  })

  it('says what it is, who it is for and how video is kept private', () => {
    render(<Landing onStart={() => {}} />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('For everyone who can no longer speak.')
    const roles = within(screen.getByRole('list', { name: 'Who it is for' })).getAllByRole('listitem')
    expect(roles.map((r) => r.textContent?.split(':')[0])).toEqual(['For the speaker', 'For the partner', 'For the caregiver'])
    expect(screen.getByText(PRIVACY_LINE)).toBeTruthy()
  })

  it('has one h1, a main landmark, a footer and the not a medical device line', () => {
    render(<Landing onStart={() => {}} />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('main')).toBeTruthy()
    expect(within(screen.getByRole('contentinfo')).getByText(NOT_MEDICAL)).toBeTruthy()
  })

  it('uses no text class smaller than 16 px (R2.4)', () => {
    const { container } = render(<Landing onStart={() => {}} />)
    expect(container.innerHTML).not.toMatch(/\btext-(xs|sm)\b/)
  })
})

describe('figures and their sources (R5.5)', () => {
  it('renders each figure with a source link to its URL, opening in a new tab', () => {
    render(<Landing onStart={() => {}} facts={FACTS} />)
    for (const f of FACTS) {
      expect(screen.getByText(f.text)).toBeTruthy()
      const link = screen.getByRole('link', { name: new RegExp(`Source: ${f.sourceLabel}`) })
      expect(link.getAttribute('href')).toBe(f.sourceUrl)
      expect(link.getAttribute('target')).toBe('_blank')
      const rel = (link.getAttribute('rel') ?? '').split(/\s+/)
      expect(rel).toContain('noopener')
      expect(rel).toContain('noreferrer')
      expect(link.className).toContain('source-link')
    }
  })

  it('gives every source link at least a 240 by 120 box by its class (R4.1)', () => {
    expect(px(rule('.source-link'), 'min-width')).toBeGreaterThanOrEqual(240)
    expect(px(rule('.source-link'), 'min-height')).toBeGreaterThanOrEqual(120)
  })

  it('does not render an entry without a URL', () => {
    const noUrl: LandingFact = { id: 'none', text: 'A figure nobody has checked.', sourceLabel: 'Nobody', sourceUrl: '' }
    render(<Landing onStart={() => {}} facts={[...FACTS, noUrl]} />)
    expect(screen.queryByText(noUrl.text)).toBeNull()
    expect(screen.getAllByRole('link')).toHaveLength(FACTS.length)
  })

  it('renders no figure and no gap section when the list is empty', () => {
    render(<Landing onStart={() => {}} facts={[]} />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Talking should not have to wait.' })).toBeNull()
  })

  it('shows the verified figures from landingFacts.ts by default, exactly as written', () => {
    render(<Landing onStart={() => {}} />)
    expect(LANDING_FACTS.length).toBeGreaterThan(0)
    for (const f of LANDING_FACTS) {
      expect(screen.getByText(f.text)).toBeTruthy()
      expect(document.querySelector(`[data-fact="${f.id}"] a`)?.getAttribute('href')).toBe(f.sourceUrl)
    }
  })

  it('has no figure in the page that is not from landingFacts.ts', () => {
    const { container } = render(<Landing onStart={() => {}} facts={[]} />)
    // The figures the old page carried with no source.
    for (const unsourced of ['25,000', '2,00,000', '8 to 10', '150', '61%']) {
      expect(container.textContent).not.toContain(unsourced)
    }
  })
})

describe('below the fold (R5.4)', () => {
  it('has How it works with four steps and Private by design, with no second start button', () => {
    render(<Landing onStart={() => {}} />)
    const how = screen.getByRole('region', { name: 'A pointer, a board, and your own voice.' })
    expect(within(how).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByRole('region', { name: 'Your face never leaves the room.' })).toBeTruthy()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })
})

describe('the talking dial (R5.6)', () => {
  it('has a text alternative', () => {
    render(<Landing onStart={() => {}} />)
    expect(screen.getByRole('img', { name: DIAL_LABEL })).toBeTruthy()
  })

  it('with reduced motion shows the whole word and starts no timers', () => {
    mockReducedMotion(true)
    vi.useFakeTimers()
    render(<Landing onStart={() => {}} />)
    expect(document.querySelector('[data-dial-word]')?.textContent).toBe('HELLO')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('without reduced motion spells letter by letter', () => {
    mockReducedMotion(false)
    vi.useFakeTimers()
    render(<Landing onStart={() => {}} />)
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    act(() => {
      vi.advanceTimersByTime(900)
    })
    expect(document.querySelector('[data-dial-word]')?.textContent).toBe('H')
  })
})
