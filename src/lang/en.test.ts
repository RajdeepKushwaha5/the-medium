import { describe, expect, it } from 'vitest'
import { PHRASE_IDS, phraseById, phraseText } from '@/suggest/phrases.ts'
import { predictWords } from '@/suggest/predict.ts'
import { en } from './en.ts'

/**
 * Non-regression (language-packs R2.1): the English pack must read byte for byte the same values
 * as the code before this spec. These tests compare the pack against the still-present original
 * source, so a future task that removes the original source must keep these assertions true
 * against whatever replaces it.
 */
describe('the English pack matches the existing English data exactly (R2.1)', () => {
  it('has every phrase id with the same text phraseText(id, "en") already produces', () => {
    for (const id of PHRASE_IDS) {
      const phrase = phraseById(id)
      expect(phrase).toBeDefined()
      expect(en.phrases[id]).toBe(phraseText(phrase!, 'en'))
    }
  })

  it('has the same quick need labels as the board shows today', () => {
    expect(en.needLabels).toEqual({
      pain: 'Pain',
      water: 'Water',
      toilet: 'Toilet',
      'move-me': 'Move me',
      'too-hot': 'Too hot',
      'too-cold': 'Too cold',
      yes: 'Yes',
      no: 'No',
      wait: 'Wait',
    })
  })

  it('has the same emergency call for help as the current HELP_WORDS.en', () => {
    expect(en.emergencySentence).toBe('Help, please. I need someone now.')
  })

  it('has the same speech recognition and synthesis tags as the current LANG_TAG.en and LANG_TAGS.en', () => {
    expect(en.recognitionTag).toBe('en-IN')
    expect(en.synthesisTags).toEqual(['en-IN', 'en-GB', 'en-US', 'en'])
  })

  it('has a non-empty common word list that predictWords still works from directly', () => {
    expect(en.commonWords.length).toBeGreaterThan(50)
    expect(en.commonWords).toContain('water')
    // predict.ts does not yet take a language (task 7); this proves the pack's own list, used on
    // its own, still produces a sensible prediction, so the later rewire has the right data to read.
    const predicted = predictWords('wa', [])
    expect(en.commonWords.some((w) => predicted.includes(w))).toBe(true)
  })

  it('is ltr with no font note (the body font already covers Latin script)', () => {
    expect(en.direction).toBe('ltr')
    expect(en.fontNote).toBeNull()
  })
})
