/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const raw = readFileSync(resolve(process.cwd(), 'src/app/theme.css'), 'utf8')
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '')

/** Returns the text between the braces that open at `openIndex`, and the index just past the close. */
function balanced(text: string, openIndex: number): { body: string; end: number } {
  let depth = 0
  for (let i = openIndex; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    if (text[i] === '}') {
      depth -= 1
      if (depth === 0) return { body: text.slice(openIndex + 1, i), end: i + 1 }
    }
  }
  throw new Error('Unbalanced braces in theme.css')
}

/** Removes every block that starts with the given at-rule header and returns what was removed. */
function extractBlocks(text: string, header: RegExp): { rest: string; blocks: { header: string; body: string }[] } {
  const blocks: { header: string; body: string }[] = []
  let rest = ''
  let cursor = 0
  const pattern = new RegExp(header.source, 'g')
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    const open = text.indexOf('{', m.index)
    const { body, end } = balanced(text, open)
    blocks.push({ header: text.slice(m.index, open).trim(), body })
    rest += text.slice(cursor, m.index)
    cursor = end
    pattern.lastIndex = end
  }
  rest += text.slice(cursor)
  return { rest, blocks }
}

const reducedSplit = extractBlocks(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/)
const reducedCss = reducedSplit.blocks.map((b) => b.body).join('\n')
const keyframeSplit = extractBlocks(reducedSplit.rest, /@keyframes\s+[\w-]+/)
const keyframes = new Map(keyframeSplit.blocks.map((b) => [b.header.replace('@keyframes', '').trim(), b.body]))
const themeSplit = extractBlocks(keyframeSplit.rest, /@theme/)
const mediaSplit = extractBlocks(themeSplit.rest, /@media\s*\([^)]*\)/)
// What is left is flat rules. Width media queries only change type tokens, so they are dropped too.
const rules = [...mediaSplit.rest.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selector: (m[1] ?? '').trim(),
  body: m[2] ?? '',
}))

function declaration(body: string, property: 'animation' | 'transition'): string | null {
  const m = new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`).exec(body)
  return m?.[1]?.trim() ?? null
}

// Design section 7: the animation and transition of every row, pinned. A change here is a design change.
const EXPECTED_ANIMATIONS: Record<string, string> = {
  '.candle-glow': 'candle 6000ms ease-in-out infinite',
  '.rise': 'rise 400ms ease-out both',
  '.flash': 'selected 550ms ease-out',
  '.crossfade': 'crossfade 200ms ease-in-out both',
  '.shimmer': 'shimmer 1600ms linear infinite',
  '.speaking-bar': 'speak 1000ms ease-in-out infinite',
  '.spin-ring': 'spin-ring 1200ms linear infinite',
  '.fade-in': 'fade-in 250ms ease-out both',
  '.dot-pulse': 'dot-pulse 2000ms ease-in-out infinite',
  '.dot-enter': 'dot-enter 300ms ease-out both',
  '.dot-breathe': 'dot-breathe 2400ms ease-in-out infinite',
  '.slide-in': 'slide-in 250ms ease-out both',
  '.caret': 'caret 1060ms steps(2, jump-none) infinite',
  '.alarm-bg': 'alarm 2000ms ease-in-out infinite',
  '.wood-breathe::before': 'breathe 8000ms ease-in-out infinite',
}
const EXPECTED_TRANSITIONS: Record<string, string> = {
  '.tile-motion': 'transform 200ms ease-out, box-shadow 200ms ease-out, border-color 200ms ease-out',
  '.cursor-fade': 'opacity 200ms ease-out',
  '.glide': 'transform 720ms cubic-bezier(0.45, 0, 0.2, 1)',
  '.letter-lit': 'font-size 300ms ease-out, fill 300ms ease-out, filter 300ms ease-out',
}

const animationRules = rules.flatMap((r) => {
  const value = declaration(r.body, 'animation')
  return value ? [{ selector: r.selector, value }] : []
})
const transitionRules = rules.flatMap((r) => {
  const value = declaration(r.body, 'transition')
  return value ? [{ selector: r.selector, value }] : []
})

describe('motion table (R19.1)', () => {
  for (const [selector, value] of Object.entries(EXPECTED_ANIMATIONS)) {
    it(`${selector} animates as ${value}`, () => {
      expect(animationRules.find((r) => r.selector === selector)?.value).toBe(value)
    })
  }
  for (const [selector, value] of Object.entries(EXPECTED_TRANSITIONS)) {
    it(`${selector} transitions as ${value}`, () => {
      expect(transitionRules.find((r) => r.selector === selector)?.value).toBe(value)
    })
  }

  it('has no animation or transition outside the table', () => {
    const known = new Set([...Object.keys(EXPECTED_ANIMATIONS), ...Object.keys(EXPECTED_TRANSITIONS)])
    const stray = [...animationRules, ...transitionRules].filter((r) => !known.has(r.selector)).map((r) => r.selector)
    expect(stray).toEqual([])
  })

  it('uses every keyframes block, and every animation names a keyframes block', () => {
    const used = new Set(animationRules.map((r) => r.value.split(/\s+/)[0]))
    expect([...keyframes.keys()].filter((name) => !used.has(name))).toEqual([])
    expect([...used].filter((name) => name !== undefined && !keyframes.has(name))).toEqual([])
  })

  it('has the alarm pulse and the selection flash from the design, and no old keyframes', () => {
    expect(keyframes.get('alarm')).toContain('--color-alarm-a')
    expect(keyframes.get('alarm')).toContain('--color-alarm-b')
    expect(keyframes.get('selected')).toContain('0 0 0 8px')
    expect(keyframes.get('selected')).toContain('0 0 0 30px')
  })
})

describe('calm motion (R19.4)', () => {
  const repeating = animationRules.filter((r) => /\binfinite\b/.test(r.value))

  it('has repeating animations (the check below is not vacuous)', () => {
    expect(repeating.length).toBeGreaterThanOrEqual(8)
  })

  it('has no repeating animation faster than 1000 ms, so nothing flashes 3 times a second', () => {
    for (const r of repeating) {
      const ms = /(\d+)ms/.exec(r.value)
      expect(Number(ms?.[1]), r.selector).toBeGreaterThanOrEqual(1000)
    }
  })

  it('never swings opacity by more than 0.08 in a repeating animation', () => {
    for (const r of repeating) {
      const body = keyframes.get(r.value.split(/\s+/)[0] ?? '') ?? ''
      const values = [...body.matchAll(/opacity:\s*([\d.]+)/g)].map((m) => Number(m[1]))
      if (values.length === 0) continue
      expect(Math.max(...values) - Math.min(...values), r.selector).toBeLessThanOrEqual(0.08 + 1e-9)
    }
  })
})

describe('reduced motion (R19.2, R19.3)', () => {
  it('has one prefers-reduced-motion block', () => {
    expect(reducedSplit.blocks).toHaveLength(1)
  })

  it('turns off every animation and transition, including pseudo elements', () => {
    expect(reducedCss).toMatch(/\*,\s*\*::before,\s*\*::after\s*\{[^}]*animation:\s*none\s*!important/)
    expect(reducedCss).toMatch(/\*,\s*\*::before,\s*\*::after\s*\{[^}]*transition:\s*none\s*!important/)
  })

  it('declares no motion of its own inside the block', () => {
    const declared = [...reducedCss.matchAll(/(animation|transition):\s*([^;]+);/g)]
    for (const m of declared) expect(m[2]?.trim(), m[1]).toBe('none !important')
  })

  it('gives each animation that carries meaning a static replacement', () => {
    expect(reducedCss).toMatch(/\.alarm-bg\s*\{[^}]*--color-alarm-a/)
    expect(reducedCss).toMatch(/\.speaking-bar\s*\{[^}]*scaleY\(0\.6\)/)
    expect(reducedCss).toMatch(/\.caret\s*\{[^}]*transform:\s*none/)
    expect(reducedCss).toMatch(/\.shimmer\s*\{[^}]*background-image:\s*none/)
    expect(reducedCss).toMatch(/\.wood-breathe::before\s*\{[^}]*opacity:\s*1/)
  })

  it('does not touch the cursor transform or the progress ring, which are input data', () => {
    expect(reducedCss).not.toMatch(/stroke-dashoffset|--dwell|translate3d/)
  })
})
