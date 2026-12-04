import { describe, expect, it } from 'vitest'
import { PHRASE_IDS, QUICK_NEED_IDS } from '@/suggest/phrases.ts'
import { bn } from './bn.ts'
import { validatePack } from './validate.ts'

const BENGALI = /[\u0980-\u09FF]/

describe('the Bengali pack (added through the Add a language pack hook)', () => {
  it('passes validatePack: every phrase id and need id present, emergency text non-empty (R1, R3)', () => {
    expect(validatePack(bn, PHRASE_IDS, QUICK_NEED_IDS)).toEqual([])
  })

  it('has every phrase id, each in Bengali script', () => {
    for (const id of PHRASE_IDS) {
      expect(bn.phrases[id], `missing phrase for ${id}`).toBeTruthy()
      expect(BENGALI.test(bn.phrases[id]), `${id} should be in Bengali script, got: ${bn.phrases[id]}`).toBe(true)
    }
  })

  it('has every quick need label, each in Bengali script', () => {
    for (const id of QUICK_NEED_IDS) {
      expect(bn.needLabels[id], `missing need label for ${id}`).toBeTruthy()
      expect(BENGALI.test(bn.needLabels[id])).toBe(true)
    }
  })

  it('has a non-empty emergency sentence, title and instruction, all in Bengali script', () => {
    expect(bn.emergencySentence.trim().length).toBeGreaterThan(0)
    expect(bn.emergencyTitle.trim().length).toBeGreaterThan(0)
    expect(bn.emergencyInstruction.trim().length).toBeGreaterThan(0)
    expect(BENGALI.test(bn.emergencySentence)).toBe(true)
    expect(BENGALI.test(bn.emergencyTitle)).toBe(true)
    expect(BENGALI.test(bn.emergencyInstruction)).toBe(true)
  })

  it('has a non-empty common word list, in Bengali script', () => {
    expect(bn.commonWords.length).toBeGreaterThan(0)
    expect(bn.commonWords.every((w) => BENGALI.test(w))).toBe(true)
  })

  it('has real speech recognition and synthesis tags for Bengali', () => {
    expect(bn.recognitionTag).toBe('bn-IN')
    expect(bn.synthesisTags).toContain('bn-IN')
  })

  it('names no font: no Bengali font is installed in this project yet', () => {
    expect(bn.fontNote).toBeNull()
  })

  it('shares the same phrase id set as every other installed pack (R1.3, R7.4)', () => {
    expect(Object.keys(bn.phrases).sort()).toEqual([...PHRASE_IDS].sort())
  })
})
