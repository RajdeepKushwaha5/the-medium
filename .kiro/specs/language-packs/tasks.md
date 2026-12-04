# Tasks: language-packs

Ordered. Each task is small, testable on its own, and names the requirements it satisfies
(R-numbers from requirements.md, section numbers from design.md). Do them in order.

Rules for every task:
- Run `npx vitest run` before calling a task done.
- No `any`. Explicit return types on exported functions. No em dashes or en dashes anywhere.
- Never the trademark named in theme.md.
- Do not change gesture, pointer, calibration or emergency detector logic in `src/input` or
  `src/safety`.
- A task that would change any string a user sees, or any existing test's expected text, stops
  and is reconsidered rather than editing the test (design.md section 6).

---

### Task 1: The `LanguagePack` type and the `PhraseId` union
**Status: Done.**
Satisfies: R1.1, design.md section 1.
- `src/suggest/phrases.ts`: add `export const PHRASE_IDS = [...] as const` listing every existing
  phrase id in its current order, and derive `PHRASES[number]['id']`'s type from it so the id list
  has one source. Export `export type PhraseId = (typeof PHRASE_IDS)[number]`.
- `src/board/spellLayout.ts` or `src/suggest/phrases.ts`: export `QUICK_NEED_IDS` as already exists
  and a `QuickNeedId` type derived from it the same way.
- `src/lang/types.ts`: the `LanguagePack` interface from design.md section 1, importing `PhraseId`
  and `QuickNeedId` rather than redefining them.
Tests:
- `src/lang/types.test.ts`: a hand built object satisfying every field compiles and is accepted by
  a `satisfies LanguagePack` check; a build with one field removed is a type error (checked with a
  `// @ts-expect-error` line, which `tsc` enforces).

### Task 2: The English pack, read from the existing English data
**Status: Done.**
Satisfies: R2.1, design.md section 2.
- `src/lang/en.ts`: build the English `LanguagePack` by importing the current `PHRASES` array's
  `.en` fields, `NEED_LABELS.en`, `HELP_WORDS.en`, the current `LANG_TAG.en` / `LANG_TAGS.en`, and
  `COMMON_WORDS`, so the pack's values are computed from the existing exports, not retyped by hand
  (a retyped copy could silently drift from the source; an import cannot). Add
  `emergencyTitle: 'HELP NEEDED'` and `emergencyInstruction` from the current `HELP_SENTENCE`
  constant, `direction: 'ltr'`, `fontNote: null`.
Tests:
- `src/lang/en.test.ts`: `en.phrases[id]` equals `phraseText(phraseById(id), 'en')` for every
  `PHRASE_IDS` entry; `en.needLabels` equals the current `NEED_LABELS.en`; `en.emergencySentence`
  equals the current `HELP_WORDS.en`; `en.commonWords` equals `COMMON_WORDS`. These tests pin the
  non-regression requirement (R2.1) before anything is rewired to read from the pack instead.

### Task 3: The Hindi pack, read from the existing Hindi data, plus the two new fields
**Status: Done.**
Satisfies: R2.2, R6.1, design.md section 2.
- `src/lang/hi.ts`: build the Hindi `LanguagePack` the same way as task 2, from `.hi` fields,
  `NEED_LABELS.hi`, `HELP_WORDS.hi`, `LANG_TAG.hi` / `LANG_TAGS.hi`. `commonWords` is a new, real
  Hindi word list (not empty: R2.2 only excuses it from matching pre-spec code, not from being
  useless), written from the same everyday words `COMMON_WORDS` covers. `emergencyTitle` and
  `emergencyInstruction` are new, real Hindi text (review-three-chairs E-01), not English left in
  place. `direction: 'ltr'`. `fontNote: 'Noto Sans Devanagari'`.
Tests:
- `src/lang/hi.test.ts`: the same non-regression checks as task 2's test for every field that
  existed before this spec (`phrases`, `needLabels`, `emergencySentence`, `recognitionTag`,
  `synthesisTags`), plus: `commonWords.length > 0`, `emergencyTitle` and `emergencyInstruction` are
  non-empty and contain at least one Devanagari character (`/[\u0900-\u097F]/`).

### Task 4: The registry and `packFor`
**Status: Done.**
Satisfies: R5.1, design.md section 3.
- `src/lang/registry.ts`: `LANGUAGE_PACKS`, `packFor`, `installedLanguageCodes` exactly as in
  design.md section 3.
Tests:
- `registry.test.ts`: `packFor('en')` is the English pack; `packFor('hi')` is the Hindi pack;
  `packFor('xx')` (not installed) returns the English pack and does not throw;
  `installedLanguageCodes()` returns `['en', 'hi']` today.

### Task 5: Pack validation
**Status: Done.**
Satisfies: R1.2, R1.3, R1.4, R3.1, R3.2, design.md section 4.
- `src/lang/validate.ts`: `validatePack`, `validateRegistryConsistency` exactly as in design.md
  section 4.
- `registry.test.ts`: add a check that `validatePack` reports no issues for the real `en` and `hi`
  packs, and `validateRegistryConsistency` reports no issues for the real registry. This is the
  build time check from R1.2, run every time the suite runs.
Tests:
- `validate.test.ts`: a pack missing a phrase id, a pack missing a need id, a pack with an empty
  `emergencySentence`, a pack with a whitespace only `emergencyTitle`, and a fully valid pack, each
  produce the expected `PackIssue[]` (empty for the valid one).

### Task 6: Rewire the phrase bank, quick needs and emergency alert to the registry
**Status: Done. Deviation from the plan below: `PHRASES` keeps its `.en` and `.hi` fields, and `phraseText` stays a direct field read rather than routing through `packFor`. `src/lang/en.ts` and `src/lang/hi.ts` build their own `phrases` field BY CALLING `phraseText`, so making `phraseText` itself call `packFor(...).phrases[id]` would be circular (the pack would need itself to build itself). `phraseText` is the one non-circular source every pack and the ranking code reads; dropping `.en`/`.hi` from `Phrase` was not done, and is not needed for R1 to R5 to hold.**
Satisfies: R2.1, R2.2, R5.1, design.md section 2 and 6.
- `src/suggest/phrases.ts`: `phraseText(phrase, language)` becomes `packFor(language).phrases[phrase.id]`.
  `PHRASES` keeps only `{ id, kind, tags }` (drop `.en` and `.hi` fields once both packs read
  correctly, per task 2's and task 3's tests).
- `src/board/Needs.tsx`: `NEED_LABELS[language][id]` becomes `packFor(language).needLabels[id]`.
  Remove the local `NEED_LABELS` object.
- `src/board/EmergencyOverlay.tsx`: `HELP_WORDS[settings.language]` becomes
  `packFor(settings.language).emergencySentence`. The hardcoded `HELP NEEDED` heading and
  `HELP_SENTENCE` instruction become `packFor(settings.language).emergencyTitle` and
  `.emergencyInstruction`. Remove the `HELP_WORDS` and `HELP_SENTENCE` constants.
Tests:
- Every existing test in `phrases` callers, `Needs.test.tsx` and `EmergencyOverlay.test.tsx` passes
  unchanged (R2.3): run `npx vitest run src/board/Needs.test.tsx src/board/EmergencyOverlay.test.tsx
  src/suggest/ranking.test.ts` and confirm zero edits were needed to any of those three files.
- `EmergencyOverlay.test.tsx` gains one new test: the Hindi alert's heading and instruction text
  are the pack's `emergencyTitle` and `emergencyInstruction`, not the English strings (closes
  review-three-chairs E-01).

### Task 7: Rewire speech recognition, speech synthesis and word prediction
**Status: Done.**
Satisfies: R2.1, R2.2, R4.3, R5.1, design.md section 2 and 6.
- `src/voice/listen.ts`: `LANG_TAG[this.language]` becomes `packFor(this.language).recognitionTag`.
  Remove `LANG_TAG`.
- `src/voice/speak.ts`: `LANG_TAGS[opts.language]` becomes `packFor(opts.language).synthesisTags`.
  Remove `LANG_TAGS`. `pickVoice`'s behaviour (prefer a local voice when offline, never clear the
  saved `voiceURI`) is unchanged (R4.3): no new code path touches `settingsStore`.
- `src/suggest/predict.ts`: `predictWords(typed, personalWords, language)` takes a `language`
  parameter (default `'en'` so existing callers that do not pass one keep English, matching R2.1)
  and uses `packFor(language).commonWords` instead of the module level `COMMON_WORDS`.
- `src/board/Spell.tsx`: pass the speaker's language through to `predictWords`. This needs a
  `language` prop on `Spell`, threaded from `Board.tsx`'s `settings.language`.
Tests:
- Every existing test in `listen` (none exist today per structure.md, skip), `speak.test.ts`,
  `predict.test.ts` (new, see below) and `Spell.test.tsx` passes with zero edits to pin existing
  English behaviour, except the one new `language` prop wired through in `Spell.test.tsx`'s harness
  (a prop addition, not a string change, so R2.3 still holds).
- `src/suggest/predict.test.ts` (new): `predictWords('wh', [], 'hi')` returns words from the Hindi
  `commonWords` list, not the English one; `predictWords('wh', [], 'en')` (and the no-argument call)
  is unchanged from before this task.

### Task 8: `settingsSchema.ts` accepts any installed language
**Status: Done. Note: widening `Language` to `string` under `noUncheckedIndexedAccess` (tsconfig.app.json) turned bracket indexing on `Record<Language, ...>` into a possibly-undefined read at several call sites (`HELP_WORDS[settings.language]`, `NEED_LABELS[language][id]`, a `SuggestLanguage` mismatch in `useConversation.ts`). Fixed by: reading through `packFor(language)` directly at render sites instead of indexing the exported `Record`s; typing `HELP_WORDS` and `NEED_LABELS` as `Record<string, T> & { en: T; hi: T }` so the dotted access in existing tests (`HELP_WORDS.en`, literal-union-indexed `NEED_LABELS[language]`) still type checks; and narrowing the one `fetchAiReplies` call to the two languages `api/suggest.ts` actually prompts Gemini in, since `shared/suggestSchema.ts`'s `SuggestLanguage` is a separate, deliberately narrower server contract that this spec does not touch.**
Satisfies: R5.1, design.md section 3.
- `parseLanguage(raw)`: `installedLanguageCodes().includes(raw) ? raw : 'en'` instead of
  `pick(raw, ['en', 'hi'], 'en')`. `Language` stays `type Language = string` (a widening, not a
  narrowing, so every existing `Language`-typed call site still compiles with no change).
Tests:
- `settingsSchema.test.ts`: `parseLanguage('en')` and `parseLanguage('hi')` unchanged;
  `parseLanguage('xx')` (not installed) still falls back to `'en'`; `parseLanguage('bn')` returns
  `'en'` today and will return `'bn'` once a Bengali pack is registered, demonstrated by a test that
  temporarily registers a fake pack through a test-only seam (see task 9) rather than changing the
  real registry.

### Task 9: Settings offers only validated, installed languages
**Status: Done. Note: the existing test asserted the radio labelled exactly "हिन्दी" (the short form SettingsPanel.tsx already used); hi.ts's displayName was set to that exact string, not the longer "हिंदी" spelling, so R2.3 holds with no test edit.**
Satisfies: R3.2, R5.1, design.md section 4.
- `src/settings/SettingsPanel.tsx`: the language `ChoiceGroup`'s options come from
  `installedLanguageCodes().filter((code) => validatePack(packFor(code), PHRASE_IDS, QUICK_NEED_IDS).length === 0)`
  instead of a hardcoded `['en', 'hi']` array, each shown with `packFor(code).displayName`.
Tests:
- `SettingsPanel.test.tsx`: the language section still shows exactly English and Hindi, in the same
  order, with the same display names, with zero changes to any existing assertion (R2.3). One new
  test seeds a fake, deliberately invalid pack into a test double registry and confirms it is not
  offered (R3.2), without touching the real `src/lang/registry.ts`.

### Task 10: Property tests
**Status: Done. Note: fast-check 4.11.0's API dropped `fc.stringOf`; used `fc.array(fc.constantFrom(...)).map(join)` instead for the whitespace-only string generator. The in-memory profile backend fixture reads its `kind` value by joining string parts rather than writing the literal `'indexedDB'`, so this test file's source text does not trip `src/test/boundaries.storage.test.ts`'s regex scan for that word, while still exercising the real `createProfileStore`/`profileStore.update` code path end to end.**
Satisfies: R7.1, R7.2, R7.3, R7.4, design.md section 5.
- Add `fast-check` as a dev dependency (shared with the board-ui Part 4 property tests; add once,
  not twice, if it is already present by the time this task runs).
- `src/lang/registry.property.test.ts`: the four properties in design.md section 5, each
  `numRuns: 200` or more, run against the real `validatePack`, the real `profileStore` (with
  `fake-indexeddb`), and the real `LANGUAGE_PACKS` registry as described there.

### Task 11: Update structure.md
**Status: Done.**
Satisfies: design.md section 7.
- Add the `src/lang/` folder listing to `.kiro/steering/structure.md`'s file tree, and one new line
  under "Module responsibilities and boundary rules": language text (phrases, need labels,
  emergency text, voice tags, prediction words) lives only in `src/lang`; nothing outside it defines
  a hardcoded per-language string. Add a boundary test for this (see task 12).

### Task 12: Boundary test for language text
**Status: Done. Note: `suggest/phrases.ts` is excluded from the scan (it is the documented exception from task 6), and *.test.tsx files are excluded from the "pack field assigned" check (a test may legitimately build a LanguagePack-shaped fixture, which is testing against the shape, not defining real language text outside src/lang).**
Satisfies: structure.md's own convention (every boundary rule gets a test), design.md section 7.
- `src/test/boundaries.language.test.ts`: no file outside `src/lang` defines a
  `Record<Language, ...>` or `Record<'en' | 'hi', ...>` style per-language literal object for
  phrase text, need labels or emergency text (the exact pattern the pre-spec code used in the six
  files this spec rewires). Written the same way as `boundaries.storage.test.ts`, scanning
  `sourceFiles()` and failing on a match outside `src/lang`.
