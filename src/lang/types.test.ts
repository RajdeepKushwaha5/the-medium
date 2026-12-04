import { describe, expect, it } from 'vitest'
import type { PhraseId, QuickNeedId } from '@/suggest/phrases.ts'
import type { LanguagePack } from './types.ts'

/**
 * A hand built object satisfying every field compiles (R1.1). `tsc -b` is where this test earns
 * its keep: the `@ts-expect-error` line below fails the build if removing a field ever stops
 * being a type error, which would mean LanguagePack had silently become partial.
 */
const complete = {
  code: 'xx',
  displayName: 'Test',
  direction: 'ltr',
  recognitionTag: 'xx-XX',
  synthesisTags: ['xx-XX'],
  phrases: { yes: 'Yes.' } as Record<PhraseId, string>,
  needLabels: { pain: 'Pain' } as Record<QuickNeedId, string>,
  emergencySentence: 'Help.',
  emergencyTitle: 'HELP',
  emergencyInstruction: 'Please help.',
  commonWords: ['yes'],
  fontNote: null,
} satisfies LanguagePack

describe('LanguagePack', () => {
  it('accepts a fully populated pack', () => {
    expect(complete.code).toBe('xx')
  })

  it('rejects a pack missing a required field at compile time', () => {
    // @ts-expect-error emergencyTitle is required by LanguagePack; removing it must not compile.
    const incomplete: LanguagePack = {
      code: 'xx',
      displayName: 'Test',
      direction: 'ltr',
      recognitionTag: 'xx-XX',
      synthesisTags: ['xx-XX'],
      phrases: { yes: 'Yes.' } as Record<PhraseId, string>,
      needLabels: { pain: 'Pain' } as Record<QuickNeedId, string>,
      emergencySentence: 'Help.',
      emergencyInstruction: 'Please help.',
      commonWords: ['yes'],
      fontNote: null,
    }
    expect(incomplete.code).toBe('xx')
  })
})
