import { describe, expect, it } from 'vitest'
import { PHRASE_IDS, phraseById, phraseText } from '@/suggest/phrases.ts'
import { hi } from './hi.ts'

const DEVANAGARI = /[\u0900-\u097F]/

/**
 * Non-regression for every field that existed before this spec (language-packs R2.2), plus checks
 * on the two genuinely new fields this pack adds (commonWords, emergencyTitle, emergencyInstruction).
 */
describe('the Hindi pack matches the existing Hindi data for every pre-spec field (R2.2)', () => {
  it('has every phrase id with the same text phraseText(id, "hi") already produces', () => {
    for (const id of PHRASE_IDS) {
      const phrase = phraseById(id)
      expect(phrase).toBeDefined()
      expect(hi.phrases[id]).toBe(phraseText(phrase!, 'hi'))
    }
  })

  it('has the same quick need labels as the board shows today', () => {
    expect(hi.needLabels).toEqual({
      pain: 'दर्द',
      water: 'पानी',
      toilet: 'बाथरूम',
      'move-me': 'करवट',
      'too-hot': 'गर्मी',
      'too-cold': 'ठंड',
      yes: 'हाँ',
      no: 'नहीं',
      wait: 'रुको',
    })
  })

  it('has the same emergency call for help as the current HELP_WORDS.hi', () => {
    expect(hi.emergencySentence).toBe('मदद कीजिए। मुझे अभी किसी की ज़रूरत है।')
  })

  it('has the same speech recognition and synthesis tags as the current LANG_TAG.hi and LANG_TAGS.hi', () => {
    expect(hi.recognitionTag).toBe('hi-IN')
    expect(hi.synthesisTags).toEqual(['hi-IN', 'hi'])
  })

  it('names Noto Sans Devanagari as its font note', () => {
    expect(hi.fontNote).toBe('Noto Sans Devanagari')
  })
})

describe('the two fields that are genuinely new for Hindi (not a regression: R2.2)', () => {
  it('has a non-empty Hindi common word list', () => {
    expect(hi.commonWords.length).toBeGreaterThan(0)
    expect(hi.commonWords.every((w) => DEVANAGARI.test(w))).toBe(true)
  })

  it('has a non-empty emergency title and instruction, both in Devanagari (closes review-three-chairs E-01)', () => {
    expect(hi.emergencyTitle.trim().length).toBeGreaterThan(0)
    expect(hi.emergencyInstruction.trim().length).toBeGreaterThan(0)
    expect(DEVANAGARI.test(hi.emergencyTitle)).toBe(true)
    expect(DEVANAGARI.test(hi.emergencyInstruction)).toBe(true)
  })
})
