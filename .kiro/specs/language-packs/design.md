# Design: language-packs

Read with requirements.md (R-numbers) and tasks.md.

## 0. Overview

Today a "language" is a `Language = 'en' | 'hi'` string threaded through six files, each with its
own `en`/`hi` object or `Record<Language, ...>`. This design introduces one `LanguagePack` type
(`src/lang/types.ts`) and one file per language (`src/lang/en.ts`, `src/lang/hi.ts`), registered in
`src/lang/registry.ts`. Every existing module (`phrases.ts`, `Needs.tsx`, `EmergencyOverlay.tsx`,
`voice/listen.ts`, `voice/speak.ts`, `suggest/predict.ts`) reads from the registry instead of
keeping its own `en`/`hi` object. `Language` stays a plain string type (so `settingsSchema.ts` and
the profile are unaffected); it becomes "any key present in the registry" rather than a fixed union
of two literals, which is what makes adding a third language a data change, not a type change.

No module outside `src/lang` defines phrase text, need labels, emergency text, voice tags or the
common word list after this spec lands. `structure.md`'s boundary rules gain one line for this.

## 1. The `LanguagePack` shape

```ts
// src/lang/types.ts
export interface LanguagePack {
  /** The key used everywhere today as `Language`, e.g. 'en', 'hi'. Matches Settings and the profile. */
  code: string
  /** What a caregiver reads in the language choice, e.g. "English", "हिंदी". */
  displayName: string
  /** 'ltr' or 'rtl'. English and Hindi are both 'ltr' today (R6.1). */
  direction: 'ltr' | 'rtl'
  /** Speech recognition language tag, e.g. 'en-IN' (was voice/listen.ts LANG_TAG). */
  recognitionTag: string
  /** Speech synthesis tag preference order, most specific first (was voice/speak.ts LANG_TAGS). */
  synthesisTags: readonly string[]
  /** One phrase per PhraseId, see section 2 (was suggest/phrases.ts PHRASES[].en or .hi). */
  phrases: Record<PhraseId, string>
  /** One label per quick need id, short word for the tile (was board/Needs.tsx NEED_LABELS). */
  needLabels: Record<QuickNeedId, string>
  /** The emergency alert's spoken call for help (was board/EmergencyOverlay.tsx HELP_WORDS). */
  emergencySentence: string
  /** The emergency alert's title and instruction, shown and read by a screen reader (new field:
   * today these two are hardcoded English constants, HELP_SENTENCE's title text and STOP_LABEL,
   * which review-three-chairs E-01 flagged as English-only even in the Hindi alert). */
  emergencyTitle: string
  emergencyInstruction: string
  /** Word prediction's common word list for this language (was suggest/predict.ts COMMON_WORDS,
   * which had no Hindi list before this spec; R2.2 explains why that is not a regression). */
  commonWords: readonly string[]
  /** A note for the font loading step, not code: which loaded font family covers this script,
   * e.g. "Noto Sans Devanagari" for Hindi, null when the body font already covers it. */
  fontNote: string | null
}

export type PhraseId = /* the full union of ids already in suggest/phrases.ts: 'yes-please' | 'yes' | ... */
export type QuickNeedId = 'pain' | 'water' | 'toilet' | 'move-me' | 'too-hot' | 'too-cold' | 'yes' | 'no' | 'wait'
```

`PhraseId` is generated from the existing `PHRASES` array's ids, not retyped by hand, so the id list
cannot drift between the type and the data (tasks.md task 1 derives it with `(typeof PHRASE_IDS)[number]`
from a single `const PHRASE_IDS = [...] as const` that both `phrases.ts` and the packs import).

## 2. Where each pack field used to live

| Pack field | Used to live | Reader after this spec |
|---|---|---|
| `phrases` | `suggest/phrases.ts` `PHRASES[].en` / `.hi` | `suggest/phrases.ts` keeps `PHRASES` as the list of `{ id, kind, tags }` (language-neutral metadata), and calls `packFor(language).phrases[id]` for the text. `phraseText()` becomes a thin wrapper over this. |
| `needLabels` | `board/Needs.tsx` `NEED_LABELS` | `Needs.tsx` calls `packFor(language).needLabels[id]`. |
| `emergencySentence` | `board/EmergencyOverlay.tsx` `HELP_WORDS` | `EmergencyOverlay.tsx` calls `packFor(settings.language).emergencySentence`. |
| `emergencyTitle`, `emergencyInstruction` | hardcoded `HELP_NEEDED` JSX text and `HELP_SENTENCE` constant | `EmergencyOverlay.tsx` reads both from the pack. This also fixes review-three-chairs E-01 (the Hindi alert's title and instruction were English) as a side effect of the refactor, with real Hindi text supplied in `src/lang/hi.ts`. |
| `recognitionTag` | `voice/listen.ts` `LANG_TAG` | `listen.ts` calls `packFor(language).recognitionTag`. |
| `synthesisTags` | `voice/speak.ts` `LANG_TAGS` | `speak.ts` calls `packFor(language).synthesisTags`. |
| `commonWords` | `suggest/predict.ts` `COMMON_WORDS` (English only) | `predict.ts` takes a `language` parameter and calls `packFor(language).commonWords`; callers (`Spell.tsx`) pass the speaker's language through. |
| `direction` | nowhere (new) | Any element rendering pack controlled text gets `dir={pack.direction}`, a no-op today since both packs are `ltr` (R6.1). |
| `fontNote` | a comment in `theme.css` about `:lang(hi)` | `src/lang/hi.ts`'s `fontNote` documents the existing Noto Sans Devanagari load; `theme.css` is unchanged (it already works), this just gives the fact one machine readable home for future packs. |

## 3. The registry

```ts
// src/lang/registry.ts
import { en } from './en.ts'
import { hi } from './hi.ts'
import type { LanguagePack } from './types.ts'

export const LANGUAGE_PACKS: Record<string, LanguagePack> = { en, hi }

/** The pack for a language code, or the English pack if the code is not installed (never throws:
 * a bad or old saved language value must not crash the board). */
export function packFor(code: string): LanguagePack {
  return LANGUAGE_PACKS[code] ?? en
}

export function installedLanguageCodes(): string[] {
  return Object.keys(LANGUAGE_PACKS)
}
```

`settingsSchema.ts`'s `parseLanguage` changes from `pick(raw, ['en', 'hi'], 'en')` to
`installedLanguageCodes().includes(raw) ? raw : 'en'`, so a new pack becomes a valid saved value
with no change to the parsing logic itself (R5.1).

## 4. Validating a pack (R1.2, R1.3, R1.4, R3.1, R3.2)

```ts
// src/lang/validate.ts
export interface PackIssue { pack: string; field: string; message: string }

/** Every structural rule from R1 and R3, run against one pack with no other pack to compare to. */
export function validatePack(pack: LanguagePack, requiredPhraseIds: readonly string[], requiredNeedIds: readonly string[]): PackIssue[]

/** R1.3: every installed pack has the same phrase id set. Run across the whole registry. */
export function validateRegistryConsistency(packs: Record<string, LanguagePack>): PackIssue[]
```

`validatePack` checks: every `PhraseId` and `QuickNeedId` key present (R1.1, R1.2), `emergencySentence`
and `emergencyTitle` non-empty after `.trim()` (R3.1). `SettingsPanel`'s language `ChoiceGroup` is
built from `installedLanguageCodes().filter((code) => validatePack(packFor(code), ...).length === 0)`,
so a pack that fails validation is never offered as a choice (R3.2), and this filter is unit tested
directly rather than only through the property test.

A test in `src/lang/registry.test.ts` runs `validatePack` and `validateRegistryConsistency` against
the real `LANGUAGE_PACKS` at test time, so a broken pack fails the build (R1.2) long before any
property test runs.

## 5. Property tests (R7, implemented with fast-check, dev dependency added in this spec)

Property tests live in `src/lang/registry.property.test.ts`. Each one runs at least 200 cases
(`fc.assert(fc.property(...), { numRuns: 200 })`), per this project's property testing convention
established for Part 4 of the board-ui work.

1. **Every pack has every string key** (R7.1): `fc.property` generates a pack shape from
   `fc.record` over the `LanguagePack` fields (random but well typed strings, random but complete
   key sets for `phrases` and `needLabels`), and asserts `validatePack` reports no missing field
   issue when every required key is present, and does report one when a `fc.oneof` pick removes
   exactly one key. This tests `validatePack` itself, which both shipped packs and any future pack
   must pass.
2. **The emergency sentence is never empty** (R7.2): `fc.property` generates random non-empty
   `emergencySentence` and `emergencyTitle` strings (including strings that are only whitespace,
   to prove the `.trim()` check in `validatePack` catches them) and asserts `validatePack` flags
   the whitespace-only case and passes the non-empty, non-whitespace case.
3. **Switching language never loses the profile** (R7.3): `fc.property` generates a random
   `SpeakerProfile`-shaped object (using the existing `defaultProfile()` as a base with randomised
   field values through `fc.record`) and a random target language code from
   `installedLanguageCodes()`, calls the real `updateSpeaker({ language: target })` path (actually
   `profileStore.update`, the same function Settings calls), and asserts every field except
   `language` is deep-equal before and after. This runs against the real `profileStore` module with
   `fake-indexeddb`, already used elsewhere in this project's profile tests, not a mock of it.
4. **Phrase id sets match across packs** (R7.4): `fc.property` picks two installed pack codes with
   `fc.constantFrom(...installedLanguageCodes())` and asserts
   `new Set(Object.keys(packFor(a).phrases))` equals `new Set(Object.keys(packFor(b).phrases))`.
   Run against the real registry, so it is really checking `en` against `hi` today, and will check
   any newly added pack the moment it is registered.

## 6. Non-regression strategy (R2)

Tasks 2 to 7 (tasks.md) each move one field out of its old home and into the pack files, in the
order least to most call sites, running the full existing test suite after each move with zero
changes to any existing test's expected string. If an existing test needs to change at all, that is
a sign the move changed visible behaviour, which this spec forbids (the non-negotiable at the top
of requirements.md); the task stops and the move is reconsidered rather than the test being edited
to match a new string.

## 7. File list

New: `src/lang/types.ts`, `src/lang/en.ts`, `src/lang/hi.ts`, `src/lang/registry.ts`,
`src/lang/validate.ts`, `src/lang/registry.test.ts`, `src/lang/registry.property.test.ts`.

Changed: `suggest/phrases.ts`, `board/Needs.tsx`, `board/EmergencyOverlay.tsx`, `voice/listen.ts`,
`voice/speak.ts`, `suggest/predict.ts`, `board/Spell.tsx` (passes language to `predictWords`),
`profile/settingsSchema.ts` (`parseLanguage`), `settings/SettingsPanel.tsx` (language choice list
built from `installedLanguageCodes()` filtered by validation), `structure.md` (new module, new
boundary line: "language text lives only in `src/lang`").
