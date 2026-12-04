/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { blend, contrastRatio, hexToRgb, type Rgb } from './contrast.ts'

const css = readFileSync(resolve(process.cwd(), 'src/app/theme.css'), 'utf8')

/** The declarations inside the @theme block, name to value. */
function themeTokens(): Map<string, string> {
  const start = css.indexOf('@theme {')
  const end = css.indexOf('\n}', start)
  const block = css.slice(start, end)
  const tokens = new Map<string, string>()
  for (const m of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) {
    if (m[1] !== undefined && m[2] !== undefined) tokens.set(m[1], m[2].trim())
  }
  return tokens
}

const tokens = themeTokens()

function colour(name: string): Rgb {
  const value = tokens.get(`--color-${name}`)
  if (value === undefined) throw new Error(`Missing token --color-${name}`)
  return hexToRgb(value)
}

const WHITE: Rgb = [255, 255, 255]

/** Worst case bare wood: wood-900 with the candle pool (18 percent) and grain (8 percent) stacked. */
function worstWood(): Rgb {
  const withCandle = blend([255, 190, 110], colour('wood-900'), 0.18)
  return blend([255, 230, 190], withCandle, 0.08)
}

// Design section 1.1: token name and value. A change here is a design change.
const EXPECTED_TOKENS: Record<string, string> = {
  'wood-950': '#0a0502',
  'wood-900': '#110904',
  'wood-800': '#1b1008',
  'wood-700': '#2a190c',
  'wood-600': '#3a2413',
  'wood-500': '#4d321b',
  'parchment': '#f3e6c8',
  'parchment-muted': '#d6c7a3',
  'brass-200': '#fbe7b4',
  'brass-300': '#f0cf7e',
  'brass-400': '#e2b85c',
  'brass-500': '#c9963b',
  'brass-700': '#7a5a22',
  'glow': '#ffd27a',
  'ember': '#e8783f',
  'danger': '#ff5f52',
  'calm': '#8fd6a0',
  'danger-bg': '#5a160e',
  'alarm-a': '#7a0c06',
  'alarm-b': '#a3140b',
  'disabled': '#a39578',
}

describe('theme tokens (R1.1)', () => {
  for (const [name, value] of Object.entries(EXPECTED_TOKENS)) {
    it(`--color-${name} is ${value}`, () => {
      expect(tokens.get(`--color-${name}`)).toBe(value)
    })
  }

  it('defines the scrim and the font tokens', () => {
    expect(tokens.get('--color-scrim')).toBe('rgb(10 5 2 / 0.72)')
    expect(tokens.get('--font-display')).toContain('Cinzel')
    expect(tokens.get('--font-body')).toContain('Atkinson Hyperlegible')
  })

  it('has dropped every legacy alias', () => {
    for (const legacy of ['wood', 'surface', 'brass', 'text', 'warning']) {
      expect(tokens.has(`--color-${legacy}`), `--color-${legacy}`).toBe(false)
    }
    expect(css).not.toMatch(/var\(--color-(wood|surface|brass|text|warning)\)/)
  })
})

interface Pair {
  label: string
  fg: () => Rgb
  bg: () => Rgb
  need: number
}

const pair = (label: string, fg: () => Rgb, bg: () => Rgb, need: number): Pair => ({ label, fg, bg, need })
const t = (name: string) => (): Rgb => colour(name)

// Design section 1.3, one row each, in the same order. Row numbers are in the label.
const PAIRS: Pair[] = [
  pair('1 parchment on wood-900', t('parchment'), t('wood-900'), 4.5),
  pair('2 parchment on wood-800', t('parchment'), t('wood-800'), 4.5),
  pair('3 parchment on wood-700', t('parchment'), t('wood-700'), 4.5),
  pair('4 parchment on wood-600', t('parchment'), t('wood-600'), 4.5),
  pair('5 parchment on wood-950', t('parchment'), t('wood-950'), 4.5),
  pair('6 parchment-muted on wood-900', t('parchment-muted'), t('wood-900'), 4.5),
  pair('7 parchment-muted on wood-700', t('parchment-muted'), t('wood-700'), 4.5),
  pair('8 parchment-muted on wood-600', t('parchment-muted'), t('wood-600'), 4.5),
  pair('9 parchment-muted on wood-950', t('parchment-muted'), t('wood-950'), 4.5),
  pair('10 brass-200 on wood-900', t('brass-200'), t('wood-900'), 4.5),
  pair('11 brass-200 on wood-700', t('brass-200'), t('wood-700'), 4.5),
  pair('12 brass-300 on wood-900', t('brass-300'), t('wood-900'), 4.5),
  pair('13 brass-300 on wood-700', t('brass-300'), t('wood-700'), 4.5),
  pair('14 brass-300 on wood-950', t('brass-300'), t('wood-950'), 4.5),
  pair('15 brass-400 on wood-900', t('brass-400'), t('wood-900'), 4.5),
  pair('16 brass-400 on wood-700', t('brass-400'), t('wood-700'), 4.5),
  pair('17 brass-500 on wood-900 (border)', t('brass-500'), t('wood-900'), 3),
  pair('18 brass-500 on wood-700 (border)', t('brass-500'), t('wood-700'), 3),
  pair('19 wood-900 on brass-300', t('wood-900'), t('brass-300'), 4.5),
  pair('20 wood-900 on brass-400', t('wood-900'), t('brass-400'), 4.5),
  pair('21 wood-900 on brass-500', t('wood-900'), t('brass-500'), 4.5),
  pair('22 wood-900 on brass-500 with 10 percent black shade', t('wood-900'), () => blend([0, 0, 0], colour('brass-500'), 0.1), 4.5),
  pair('23 wood-900 on brass-200', t('wood-900'), t('brass-200'), 4.5),
  pair('24 parchment on hovered plaque', t('parchment'), () => blend([255, 200, 110], colour('wood-700'), 0.22), 4.5),
  pair('25 brass-300 on hovered plaque', t('brass-300'), () => blend([255, 200, 110], colour('wood-700'), 0.22), 4.5),
  pair('26 white on danger-bg', () => WHITE, t('danger-bg'), 4.5),
  pair('27 danger on wood-900', t('danger'), t('wood-900'), 3),
  pair('28 danger on wood-700', t('danger'), t('wood-700'), 3),
  pair('29 ember on wood-900', t('ember'), t('wood-900'), 4.5),
  pair('30 ember on wood-700', t('ember'), t('wood-700'), 4.5),
  pair('31 ember on wood-950', t('ember'), t('wood-950'), 4.5),
  pair('32 calm on wood-900', t('calm'), t('wood-900'), 3),
  pair('33 calm on wood-700', t('calm'), t('wood-700'), 3),
  pair('34 wood-900 on calm', t('wood-900'), t('calm'), 3),
  pair('35 glow on wood-900', t('glow'), t('wood-900'), 3),
  pair('36 glow on wood-700', t('glow'), t('wood-700'), 3),
  pair('37 glow on wood-950', t('glow'), t('wood-950'), 3),
  pair('38 wood-950 on brass-400', t('wood-950'), t('brass-400'), 3),
  pair('39 wood-950 on brass-200', t('wood-950'), t('brass-200'), 3),
  pair('40 danger on wood-950', t('danger'), t('wood-950'), 3),
  pair('41 brass-400 on wood-900', t('brass-400'), t('wood-900'), 3),
  pair('42 white on alarm-a', () => WHITE, t('alarm-a'), 4.5),
  pair('43 white on alarm-b', () => WHITE, t('alarm-b'), 4.5),
  pair('44 alarm-a on white', t('alarm-a'), () => WHITE, 4.5),
  pair('45 disabled on wood-700', t('disabled'), t('wood-700'), 4.5),
  pair('46 parchment on page dim', t('parchment'), () => blend(colour('wood-950'), colour('wood-700'), 0.72), 4.5),
  pair('47 worst case wood: parchment', t('parchment'), worstWood, 4.5),
  pair('48 worst case wood: parchment-muted', t('parchment-muted'), worstWood, 4.5),
  pair('49 worst case wood: brass-300', t('brass-300'), worstWood, 4.5),
  pair('50 worst case wood: brass-400', t('brass-400'), worstWood, 4.5),
]

describe('contrast pairs (R1.2, R1.3), design section 1.3', () => {
  it('lists all 50 rows', () => {
    expect(PAIRS).toHaveLength(50)
  })

  for (const p of PAIRS) {
    it(`${p.label} is at least ${p.need}:1`, () => {
      expect(contrastRatio(p.fg(), p.bg())).toBeGreaterThanOrEqual(p.need)
    })
  }

  it('documents the known non-passes honestly', () => {
    // brass-700 is never used for text or borders: it fails on wood-700.
    expect(contrastRatio(colour('brass-700'), colour('wood-700'))).toBeLessThan(3)
    // Lit brass-200 beside brass-400 is under 3:1, so the lit tile needs a check badge.
    expect(contrastRatio(colour('brass-200'), colour('brass-400'))).toBeLessThan(3)
    // These three cannot be text on worst case bare wood.
    for (const name of ['brass-500', 'ember', 'danger']) {
      expect(contrastRatio(colour(name), worstWood()), name).toBeLessThan(4.5)
    }
  })
})

describe('the tile being spoken (R15.1)', () => {
  /** The rule body for an exact selector list, from the stylesheet. */
  function rule(selector: string): string {
    const at = css.indexOf(selector)
    if (at < 0) throw new Error(`Missing rule ${selector}`)
    return css.slice(at, css.indexOf('}', at))
  }
  it('has dark text on the lit brass face, at AAA contrast, at both ends of the gradient', () => {
    const lit = rule('.lit,\n.tile.is-current')
    expect(lit).toContain('color: var(--color-wood-900)')
    expect(lit).toContain('var(--color-brass-200)')
    expect(lit).toContain('var(--color-brass-300)')
    for (const face of ['brass-200', 'brass-300']) {
      expect(contrastRatio(colour('wood-900'), colour(face)), `wood-900 on ${face}`).toBeGreaterThanOrEqual(7)
    }
  })
  it('draws the speaking bars in wood-900, which reads on lit brass', () => {
    expect(rule('.is-speaking .speaking-bar')).toContain('var(--color-wood-900)')
    expect(contrastRatio(colour('wood-900'), colour('brass-300'))).toBeGreaterThanOrEqual(3)
  })
  it('dims every tile except the one being spoken, and never dims the spoken one', () => {
    const dim = rule('.board.is-dimmed .board-dim-tiles > .tile:not(.is-speaking)')
    expect(dim).toContain('opacity: 0.6')
    expect(rule('.tile.is-speaking')).not.toContain('opacity')
  })
  it('keeps the dimmed tiles readable: parchment at 60 percent on wood-700 over the wood is at least 3:1', () => {
    const dimmedText = blend(colour('parchment'), colour('wood-900'), 0.6)
    expect(contrastRatio(dimmedText, colour('wood-900'))).toBeGreaterThanOrEqual(3)
  })
})