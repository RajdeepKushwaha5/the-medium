import { describe, expect, it } from 'vitest'
import { packFor } from '@/lang/registry.ts'
import { completeWord, predictWords } from './predict.ts'

describe('predictWords (language-packs R2.1, R4.3)', () => {
  it('without a language argument behaves exactly as before this spec: English common words', () => {
    const predicted = predictWords('wa', [])
    expect(predicted).toHaveLength(4)
    expect(packFor('en').commonWords.some((w) => predicted.includes(w))).toBe(true)
  })

  it('with language "en" explicitly, matches the no-argument call', () => {
    expect(predictWords('wa', [])).toEqual(predictWords('wa', [], 'en'))
  })

  it('with language "hi", predicts from the Hindi common word list, not the English one', () => {
    const predicted = predictWords('', [], 'hi')
    expect(predicted).toHaveLength(4)
    expect(predicted.every((w) => packFor('hi').commonWords.includes(w))).toBe(true)
  })

  it('always returns four words, never an empty slot, in either language', () => {
    expect(predictWords('xyz-not-a-real-prefix', [], 'en')).toHaveLength(4)
    expect(predictWords('xyz-not-a-real-prefix', [], 'hi')).toHaveLength(4)
  })

  it('personal words still come first, ahead of either pack\'s common words', () => {
    const predicted = predictWords('zz', ['zzyphyr'], 'en')
    expect(predicted[0]).toBe('zzyphyr')
  })
})

describe('completeWord (unchanged by this spec)', () => {
  it('replaces the partial word with the chosen one, plus a trailing space', () => {
    expect(completeWord('how are yo', 'you')).toBe('how are you ')
  })
})
