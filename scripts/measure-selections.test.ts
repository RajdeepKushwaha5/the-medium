import { describe, expect, it } from 'vitest'
import { countReplies, countSpelling, measure, report, type Exchange } from './measure-selections.ts'

describe('countSpelling', () => {
  it('counts one selection per letter, plus Space between words, plus one Speak', () => {
    const r = countSpelling('No')
    expect(r.steps).toEqual(['letter "N"', 'letter "o"', 'Speak'])
    expect(r.selections).toBe(3)
  })

  it('takes a predicted word in one selection when it saves at least one keystroke', () => {
    // "you" is in the common word list and is picked up after "y" (predictWords matches prefixes).
    const r = countSpelling('are you')
    expect(r.steps.some((s) => s.startsWith('predict'))).toBe(true)
    expect(r.selections).toBeLessThan('are you'.replace(' ', '').length + 2) // fewer than letter by letter
  })

  it('does not count a one letter "prediction" as a win: it costs the same as the letter key', () => {
    // "i" is a common word of length 1. Typing it should be exactly one selection either way.
    const r = countSpelling('I')
    expect(r.selections).toBe(2) // one letter (or an equally costly "prediction"), plus Speak
  })

  it('drops sentence punctuation from the target before counting', () => {
    const withMark = countSpelling('Yes, please.')
    const withoutMark = countSpelling('Yes please')
    expect(withMark.selections).toBe(withoutMark.selections)
  })

  it('never puts two words together with no space between them', () => {
    const r = countSpelling('I am in pain')
    const spelled = r.steps
      .filter((s) => s.startsWith('letter') || s.startsWith('predict') || s === 'space')
      .map((s) => (s === 'space' ? ' ' : /"(.*)"/.exec(s)?.[1] ?? ''))
      .join('')
    expect(spelled.split(' ')).toEqual(['I', 'am', 'in', 'pain'])
  })

  it('ends with exactly one Speak selection', () => {
    expect(countSpelling('Water please').steps.filter((s) => s === 'Speak')).toHaveLength(1)
  })
})

describe('countReplies', () => {
  const exchange: Exchange = { id: 'x', question: 'Are you hungry?', acceptableAnswers: ['Yes, please.', "I'm hungry."] }

  it('costs one selection when an acceptable answer is among the four offline replies', () => {
    const r = countReplies(exchange, 99)
    expect(r.hit).toBe(true)
    expect(r.selections).toBe(1)
  })

  it('also counts a listed equivalent reply as a hit', () => {
    const withEquivalent: Exchange = { id: 'y', question: 'Will nobody ever say this exact unmatched thing', acceptableAnswers: ['Something nobody would ever offer'], equivalentReplies: ['Yes, please.'] }
    const r = countReplies(withEquivalent, 99)
    expect(r.hit).toBe(true)
    expect(r.matchedText).toBe('Yes, please.')
  })

  it('falls back to the given spelling cost on a miss, and does not understate it', () => {
    const noMatch: Exchange = { id: 'z', question: 'What is the capital of a made up country nobody asked about', acceptableAnswers: ['A sentence the phrase bank will never offer'] }
    const r = countReplies(noMatch, 42)
    expect(r.hit).toBe(false)
    expect(r.selections).toBe(42)
    expect(r.matchedText).toBeNull()
  })

  it('matches case and punctuation insensitively', () => {
    const r = countReplies({ id: 'w', question: 'Is it time for your medicine?', acceptableAnswers: ['yes'] }, 99)
    expect(r.hit).toBe(true)
  })
})

describe('measure and report', () => {
  const exchanges: Exchange[] = [
    { id: 'a', question: 'Is it time for your medicine?', acceptableAnswers: ['Yes.'] },
    { id: 'b', question: 'A question nothing in the bank will ever match', acceptableAnswers: ['An answer nothing will ever match'] },
  ]

  it('measures every exchange and totals both costs correctly in the report', () => {
    const results = measure(exchanges)
    expect(results).toHaveLength(2)
    expect(results[0]?.replies.hit).toBe(true)
    expect(results[0]?.replies.selections).toBe(1)
    expect(results[1]?.replies.hit).toBe(false)
    expect(results[1]?.replies.selections).toBe(results[1]?.spelling.selections)

    const out = report(results, 'test note', new Date('2026-01-01'))
    expect(out).toContain('2026-01-01')
    expect(out).toContain('test note')
    expect(out).toContain('Misses')
    expect(out).toContain('1 of 2')
    const totalReplies = results.reduce((sum, r) => sum + r.replies.selections, 0)
    expect(out).toContain(`**${totalReplies} selections**`)
  })
})
