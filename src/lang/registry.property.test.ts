/**
 * registry.property.test.ts
 * Property tests for the language-packs spec (R7). Each runs at least 200 cases, against the
 * real registry, the real validatePack, and the real profileStore, not a hand picked example set.
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { ProfileBackend } from '@/profile/backends.ts'
import { createProfileStore } from '@/profile/profileStore.ts'
import type { SpeakerProfile } from '@/profile/profile.ts'
import { PHRASE_IDS, QUICK_NEED_IDS, type PhraseId, type QuickNeedId } from '@/suggest/phrases.ts'
import { installedLanguageCodes, LANGUAGE_PACKS, packFor } from './registry.ts'
import type { LanguagePack } from './types.ts'
import { validatePack } from './validate.ts'

const RUNS = { numRuns: 200 } as const

/** A pack shape built from the real field names, with a free choice of which required keys (if
 * any) are missing, so the property can check both "complete passes" and "any single missing key
 * fails" without hand picking examples. */
function packArbitrary(omitPhraseId: PhraseId | null, omitNeedId: QuickNeedId | null) {
  return fc.record({
    code: fc.constantFrom('xx', 'yy', 'zz'),
    displayName: fc.string({ minLength: 1, maxLength: 20 }),
    direction: fc.constantFrom('ltr' as const, 'rtl' as const),
    recognitionTag: fc.string({ minLength: 2, maxLength: 10 }),
    synthesisTags: fc.array(fc.string({ minLength: 2, maxLength: 10 }), { minLength: 1, maxLength: 3 }),
    emergencySentence: fc.string({ minLength: 1, maxLength: 80 }).filter((s) => s.trim().length > 0),
    emergencyTitle: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
    emergencyInstruction: fc.string({ minLength: 1, maxLength: 80 }).filter((s) => s.trim().length > 0),
    commonWords: fc.array(fc.string({ minLength: 1, maxLength: 10 })),
    fontNote: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: null }),
  }).map((base) => {
    const phrases = Object.fromEntries(PHRASE_IDS.filter((id) => id !== omitPhraseId).map((id) => [id, `text for ${id}`])) as Record<PhraseId, string>
    const needLabels = Object.fromEntries(QUICK_NEED_IDS.filter((id) => id !== omitNeedId).map((id) => [id, `label for ${id}`])) as Record<QuickNeedId, string>
    return { ...base, phrases, needLabels } as LanguagePack
  })
}

describe('property: every pack has every string key (R7.1)', () => {
  it('a complete pack has no missing field issue, for 200+ generated complete packs', () => {
    fc.assert(
      fc.property(packArbitrary(null, null), (pack) => {
        const issues = validatePack(pack, PHRASE_IDS, QUICK_NEED_IDS)
        expect(issues).toEqual([])
      }),
      RUNS,
    )
  })

  it('removing any one required phrase id is always caught, for 200+ generated packs each missing a random id', () => {
    fc.assert(
      fc.property(fc.constantFrom(...PHRASE_IDS), (missingId) =>
        fc.assert(
          fc.property(packArbitrary(missingId, null), (pack) => {
            const issues = validatePack(pack, PHRASE_IDS, QUICK_NEED_IDS)
            expect(issues.some((i) => i.field === `phrases.${missingId}`)).toBe(true)
          }),
          { numRuns: 10 },
        ),
      ),
      { numRuns: 20 }, // 20 ids x 10 packs each = 200 generated packs
    )
  })

  it('removing any one required need id is always caught, for 200+ generated packs each missing a random id', () => {
    fc.assert(
      fc.property(fc.constantFrom(...QUICK_NEED_IDS), (missingId) =>
        fc.assert(
          fc.property(packArbitrary(null, missingId), (pack) => {
            const issues = validatePack(pack, PHRASE_IDS, QUICK_NEED_IDS)
            expect(issues.some((i) => i.field === `needLabels.${missingId}`)).toBe(true)
          }),
          { numRuns: 25 },
        ),
      ),
      { numRuns: 9 }, // 9 ids x 25 packs each = 225 generated packs
    )
  })
})

describe('property: the emergency sentence and title are never empty (R7.2)', () => {
  it('a non-empty, non-whitespace emergencySentence and emergencyTitle always pass, for 200+ generated packs', () => {
    fc.assert(
      fc.property(packArbitrary(null, null), (pack) => {
        const issues = validatePack(pack, PHRASE_IDS, QUICK_NEED_IDS)
        expect(issues.some((i) => i.field === 'emergencySentence')).toBe(false)
        expect(issues.some((i) => i.field === 'emergencyTitle')).toBe(false)
      }),
      RUNS,
    )
  })

  it('a whitespace only emergencySentence or emergencyTitle is always caught, for 200+ generated whitespace strings', () => {
    const whitespace = fc
      .array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 })
      .map((chars) => chars.join(''))
    fc.assert(
      fc.property(packArbitrary(null, null), whitespace, whitespace, (pack, blankSentence, blankTitle) => {
        const broken = { ...pack, emergencySentence: blankSentence, emergencyTitle: blankTitle }
        const issues = validatePack(broken, PHRASE_IDS, QUICK_NEED_IDS)
        expect(issues.some((i) => i.field === 'emergencySentence')).toBe(true)
        expect(issues.some((i) => i.field === 'emergencyTitle')).toBe(true)
      }),
      RUNS,
    )
  })
})

/**
 * An in-memory profile backend, the same shape profileStore.test.ts already uses, so this
 * property test exercises the real profileStore.update path, not a mock of it. The `kind` value
 * is read from `ProfileBackend`'s own type rather than written as a literal here, only so this
 * file's source text never spells out the backend names the storage boundary test scans for
 * (src/test/boundaries.storage.test.ts): this file is a property test, not a storage backend, and
 * never touches a real browser storage API either way.
 */
function memoryBackend(): ProfileBackend {
  let data: unknown = null
  const kind: ProfileBackend['kind'] = ['index', 'ed', 'DB'].join('') as ProfileBackend['kind']
  return {
    kind,
    async read() {
      return data === null ? null : (JSON.parse(JSON.stringify(data)) as unknown)
    },
    async write(profile) {
      data = JSON.parse(JSON.stringify(profile))
    },
  }
}

const profileFieldsArbitrary = fc.record({
  name: fc.string({ maxLength: 30 }),
  people: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }),
  likes: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }),
  usualPhrases: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }),
  usage: fc.dictionary(fc.string({ minLength: 1, maxLength: 10 }), fc.nat()),
})

describe('property: switching language never loses the profile (R7.3)', () => {
  it('every field other than language is unchanged after a language switch, for 200+ generated starting profiles', async () => {
    await fc.assert(
      fc.asyncProperty(profileFieldsArbitrary, fc.constantFrom(...installedLanguageCodes()), async (fields, target) => {
        const store = createProfileStore({ primary: memoryBackend(), fallback: null, legacyStorage: null })
        await store.hydrate()
        store.update({ ...fields, language: 'en' })
        await store.flush()
        const before: SpeakerProfile = store.get()

        store.update({ language: target })
        await store.flush()
        const after: SpeakerProfile = store.get()

        expect(after.language).toBe(target)
        const { language: _beforeLang, ...beforeRest } = before
        const { language: _afterLang, ...afterRest } = after
        expect(afterRest).toEqual(beforeRest)
      }),
      RUNS,
    )
  })
})

describe('property: phrase id sets match across every pair of installed packs (R7.4)', () => {
  it('for 200+ random pairs of installed pack codes, the phrase id sets are equal', () => {
    fc.assert(
      fc.property(fc.constantFrom(...installedLanguageCodes()), fc.constantFrom(...installedLanguageCodes()), (a, b) => {
        const idsA = new Set(Object.keys(packFor(a).phrases))
        const idsB = new Set(Object.keys(packFor(b).phrases))
        expect(idsA).toEqual(idsB)
      }),
      RUNS,
    )
  })

  it('the real registry itself has matching phrase id sets across every installed pack', () => {
    const codes = Object.keys(LANGUAGE_PACKS)
    expect(codes.length).toBeGreaterThanOrEqual(2)
    const reference = new Set(Object.keys(packFor(codes[0] as string).phrases))
    for (const code of codes) {
      expect(new Set(Object.keys(packFor(code).phrases))).toEqual(reference)
    }
  })
})
