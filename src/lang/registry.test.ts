import { describe, expect, it } from 'vitest'
import { PHRASE_IDS, QUICK_NEED_IDS } from '@/suggest/phrases.ts'
import { LANGUAGE_PACKS, installedLanguageCodes, packFor } from './registry.ts'
import { validatePack, validateRegistryConsistency } from './validate.ts'

describe('the registry (R5.1)', () => {
  it('has English, Hindi and Bengali installed today', () => {
    expect(installedLanguageCodes().sort()).toEqual(['bn', 'en', 'hi'])
  })

  it('packFor returns the matching pack for an installed code', () => {
    expect(packFor('en').code).toBe('en')
    expect(packFor('hi').code).toBe('hi')
  })

  it('packFor falls back to English for a code that is not installed, and never throws', () => {
    expect(() => packFor('xx')).not.toThrow()
    expect(packFor('xx').code).toBe('en')
  })
})

describe('the real packs pass validation (R1.2, a build time check)', () => {
  it('validatePack reports no issues for the real English pack', () => {
    expect(validatePack(packFor('en'), PHRASE_IDS, QUICK_NEED_IDS)).toEqual([])
  })

  it('validatePack reports no issues for the real Hindi pack', () => {
    expect(validatePack(packFor('hi'), PHRASE_IDS, QUICK_NEED_IDS)).toEqual([])
  })

  it('validateRegistryConsistency reports no issues for the real registry (R1.3)', () => {
    expect(validateRegistryConsistency(LANGUAGE_PACKS)).toEqual([])
  })
})
