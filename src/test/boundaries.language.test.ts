import { describe, expect, it } from 'vitest'
import { findIn, sourceFiles } from './sourceFiles.ts'

/**
 * structure.md: "Language text lives only in src/lang." language-packs spec, task 12 (the
 * exact per-language literal pattern the pre-spec code used in six files, in
 * suggest/phrases.ts, board/Needs.tsx, board/EmergencyOverlay.tsx, voice/listen.ts,
 * voice/speak.ts and suggest/predict.ts, before this spec moved it into one pack per language).
 */
const all = sourceFiles()
/**
 * suggest/phrases.ts is the one documented exception (structure.md, language-packs task 6): its
 * `Phrase.en` / `Phrase.hi` fields and `phraseText()` must stay as direct field reads, because
 * src/lang/en.ts and src/lang/hi.ts build their own `phrases` field BY CALLING `phraseText`, so
 * routing `phraseText` itself through the registry would be circular.
 */
const outsideLang = all.filter((f) => !f.path.startsWith('src/lang/') && f.path !== 'src/suggest/phrases.ts')

describe('language text stays inside src/lang (language-packs spec)', () => {
  it('no file outside src/lang (and the one documented exception, suggest/phrases.ts) defines an object literal keyed by both "en:" and "hi:"', () => {
    const hitsEn = findIn(outsideLang, /^\s*en:\s*['"[{]/)
    const hitsHi = findIn(outsideLang, /^\s*hi:\s*['"[{]/)
    // Either on its own can be a coincidence (a variable named "en" for something unrelated);
    // both present in the same scan, outside src/lang, is the pattern this check exists to catch.
    expect({ hasEn: hitsEn.length > 0, hasHi: hitsHi.length > 0 }).toEqual({ hasEn: false, hasHi: false })
  })

  it('no file outside src/lang still defines LANG_TAG, LANG_TAGS, NEED_LABELS or HELP_WORDS as its own object literal', () => {
    // These names are kept as exports for backward compatibility (R2.3), but as values built
    // FROM the registry (Object.fromEntries(installedLanguageCodes().map(...))), never as a
    // hand written { en: ..., hi: ... } literal. The tell is the old shape: the name followed
    // directly by a `{` object literal containing a quoted English phrase or tag.
    expect(findIn(outsideLang, /\bconst\s+LANG_TAGS?\s*:\s*Record<[^>]*>\s*=\s*\{\s*en:/)).toEqual([])
    expect(findIn(outsideLang, /\bNEED_LABELS\s*:\s*Record<Language,\s*Record<NeedId/)).toEqual([])
  })

  it('scans a real number of files outside src/lang, and the five rewired files read through packFor (not vacuous)', () => {
    expect(outsideLang.length).toBeGreaterThan(50)
    // suggest/phrases.ts is not in this list: it is the one documented exception above, and does
    // not call packFor itself.
    const rewired = ['src/board/Needs.tsx', 'src/board/EmergencyOverlay.tsx', 'src/voice/listen.ts', 'src/voice/speak.ts', 'src/suggest/predict.ts']
    for (const path of rewired) {
      const file = all.find((f) => f.path === path)
      expect(file, `expected to find ${path}`).toBeDefined()
      expect(file?.code, `${path} should read through packFor`).toContain('packFor(')
    }
  })

  it('every pack field (emergencySentence, emergencyTitle, emergencyInstruction, recognitionTag, synthesisTags) is assigned only in src/lang, or in a test building its own LanguagePack-shaped fixture', () => {
    // A *.test.ts(x) file outside src/lang may legitimately build a LanguagePack-shaped object to
    // test validation or a filtered choice list (for example SettingsPanel.languages.test.tsx's
    // deliberately broken fixture pack). That is testing against the shape, not defining real
    // language text outside src/lang, so test files are excluded from this specific check.
    const nonTestOutsideLang = outsideLang.filter((f) => !/\.test\.tsx?$/.test(f.path))
    const packFields = ['emergencySentence:', 'emergencyTitle:', 'emergencyInstruction:', 'recognitionTag:', 'synthesisTags:']
    for (const field of packFields) {
      const hits = findIn(nonTestOutsideLang, new RegExp(field.replace(':', '\\s*:')))
      expect(hits, `${field} should only be assigned inside src/lang (outside test fixtures)`).toEqual([])
    }
  })
})
