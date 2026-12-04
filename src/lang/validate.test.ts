import { describe, expect, it } from 'vitest'
import type { PhraseId, QuickNeedId } from '@/suggest/phrases.ts'
import type { LanguagePack } from './types.ts'
import { validatePack, validateRegistryConsistency } from './validate.ts'

const PHRASE_IDS = ['yes', 'no'] as PhraseId[]
const NEED_IDS = ['pain', 'water'] as QuickNeedId[]

function validPack(overrides: Partial<LanguagePack> = {}): LanguagePack {
  return {
    code: 'xx',
    displayName: 'Test',
    direction: 'ltr',
    recognitionTag: 'xx-XX',
    synthesisTags: ['xx-XX'],
    phrases: { yes: 'Yes.', no: 'No.' } as Record<PhraseId, string>,
    needLabels: { pain: 'Pain', water: 'Water' } as Record<QuickNeedId, string>,
    emergencySentence: 'Help, please.',
    emergencyTitle: 'HELP',
    emergencyInstruction: 'Please help.',
    commonWords: ['yes', 'no'],
    fontNote: null,
    ...overrides,
  }
}

describe('validatePack', () => {
  it('reports no issues for a fully valid pack', () => {
    expect(validatePack(validPack(), PHRASE_IDS, NEED_IDS)).toEqual([])
  })

  it('reports a missing phrase id', () => {
    const pack = validPack({ phrases: { yes: 'Yes.' } as Record<PhraseId, string> })
    const issues = validatePack(pack, PHRASE_IDS, NEED_IDS)
    expect(issues.some((i) => i.field === 'phrases.no')).toBe(true)
  })

  it('reports a missing need id', () => {
    const pack = validPack({ needLabels: { pain: 'Pain' } as Record<QuickNeedId, string> })
    const issues = validatePack(pack, PHRASE_IDS, NEED_IDS)
    expect(issues.some((i) => i.field === 'needLabels.water')).toBe(true)
  })

  it('reports an empty emergencySentence (R3.1)', () => {
    const issues = validatePack(validPack({ emergencySentence: '' }), PHRASE_IDS, NEED_IDS)
    expect(issues.some((i) => i.field === 'emergencySentence')).toBe(true)
  })

  it('reports a whitespace only emergencyTitle as empty after trimming (R3.1)', () => {
    const issues = validatePack(validPack({ emergencyTitle: '   ' }), PHRASE_IDS, NEED_IDS)
    expect(issues.some((i) => i.field === 'emergencyTitle')).toBe(true)
  })

  it('reports an empty emergencyInstruction', () => {
    const issues = validatePack(validPack({ emergencyInstruction: '' }), PHRASE_IDS, NEED_IDS)
    expect(issues.some((i) => i.field === 'emergencyInstruction')).toBe(true)
  })
})

describe('validateRegistryConsistency (R1.3)', () => {
  it('reports no issues when every pack has the same phrase ids', () => {
    const packs = { a: validPack({ code: 'a' }), b: validPack({ code: 'b' }) }
    expect(validateRegistryConsistency(packs)).toEqual([])
  })

  it('reports a missing phrase id in one pack relative to another', () => {
    const packs = {
      a: validPack({ code: 'a' }),
      b: validPack({ code: 'b', phrases: { yes: 'Yes.' } as Record<PhraseId, string> }),
    }
    const issues = validateRegistryConsistency(packs)
    expect(issues.some((i) => i.pack === 'b' && i.message.includes('no'))).toBe(true)
  })

  it('reports no issues for a registry with only one pack', () => {
    expect(validateRegistryConsistency({ a: validPack({ code: 'a' }) })).toEqual([])
  })
})
