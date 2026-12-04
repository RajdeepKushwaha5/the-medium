# Requirements: language-packs

Read with design.md and tasks.md. The Medium ships English and Hindi today, each hand written into
six different files (`phrases.ts`, `Needs.tsx`, `EmergencyOverlay.tsx`, `voice/listen.ts`,
`voice/speak.ts`, `suggest/predict.ts`). This spec turns those six scattered places into one
`LanguagePack` per language, with English and Hindi as the first two packs, built so that adding a
third language is a data file, not a code change across the app.

**Non-negotiable:** turning English and Hindi into packs must change no string a user sees, no
voice picked, no phrase offered, and no test's expected text. The packs only move where the data
already living in the code lives; they do not translate anything new.

---

## R1. One pack per language, one shape

**R1.1** WHEN a language pack is defined, THE SYSTEM SHALL require it to supply every one of: UI
strings (the fixed English sentences currently hardcoded for the emergency alert, labels and
captions that are shown regardless of the speaker's language), the phrase bank (every entry in the
offline suggestion bank), the quick needs words and sentences, the emergency call for help sentence
and title, the speech recognition language tag, the speech synthesis language tag list, the word
prediction common word list, and a font note for scripts that need one.

**R1.2** WHEN a language pack is missing one of the fields in R1.1, THE SYSTEM SHALL fail a build
time or test time check that names the missing field and the pack, so an incomplete pack can never
reach the app.

**R1.3** WHEN the phrase bank of a language pack is checked, THE SYSTEM SHALL require it to have
exactly the same set of phrase ids as every other installed pack, in any order, so switching
language never removes or adds a kind of reply.

**R1.4** WHEN the quick needs of a language pack are checked, THE SYSTEM SHALL require it to cover
exactly the ids already defined in `QUICK_NEED_IDS` (pain, water, toilet, move-me, too-hot,
too-cold, yes, no, wait), no more and no fewer.

---

## R2. English and Hindi become the first two packs with no visible change

**R2.1** WHEN the English pack is read from its own module instead of the current hardcoded
`en` fields, THE SYSTEM SHALL produce byte for byte the same phrase text, need labels, emergency
sentence, prediction words and voice tags as the code before this spec.

**R2.2** WHEN the Hindi pack is read from its own module instead of the current hardcoded `hi`
fields, THE SYSTEM SHALL produce byte for byte the same phrase text, need labels, emergency
sentence and voice tags as the code before this spec. Hindi word prediction, which the pre-spec
code does not have, is added as a new, explicitly empty or minimal list and is not a regression
(there was nothing to preserve).

**R2.3** WHEN any existing test asserts a specific English or Hindi string, THE SYSTEM SHALL keep
that test passing unchanged, because the pack refactor must be invisible to the test suite's
expectations about user facing text.

---

## R3. The emergency sentence is never empty

**R3.1** WHEN a language pack is loaded, THE SYSTEM SHALL require its emergency call for help
sentence and its emergency alert title to each be a non-empty, trimmed string, because a silent or
blank emergency alert in a new language is a safety defect, not a cosmetic one.

**R3.2** WHEN a language pack fails the check in R3.1, THE SYSTEM SHALL prevent that pack from
being offered as a language choice in Settings, rather than silently falling back to English for
only the emergency text while the rest of the UI shows the new language (a caregiver would not
know the alert is still in a language the household does not read).

---

## R4. Switching language never loses the profile

**R4.1** WHEN the speaker's language is changed in Settings, THE SYSTEM SHALL keep every other
field of the profile unchanged: name, people, likes, usual phrases, calibration, usage counts and
device settings other than language.

**R4.2** WHEN the speaker's language is changed, THE SYSTEM SHALL re-rank the current replies in
the new language without losing the partner's last question or the conversation history.

**R4.3** WHEN the speaker's language is changed to a language whose pack has no voice installed in
this browser, THE SYSTEM SHALL fall back to the existing voice picking rule (prefer an installed
voice, then any matching tag) and SHALL NOT clear the speaker's chosen voice setting, so returning
to a language with an installed voice uses the voice again without reconfiguration.

---

## R5. Adding a language is a new pack file, not a code change

**R5.1** WHEN a new language pack module is added to the pack registry, THE SYSTEM SHALL make that
language selectable in Settings, in the offline suggestion pipeline, in quick needs, in the
emergency alert, in speech recognition and synthesis, and in word prediction, with no change to any
file outside the pack module itself and the one line that registers it.

**R5.2** WHEN a language pack is added whose script needs a font not already loaded, THE SYSTEM
SHALL record that need in the pack's font field, so the font loading step (outside this spec's
code, a build or steering concern) has one place to read it from.

---

## R6. Right to left and non-Latin script support

**R6.1** WHEN a language pack's text direction field is `rtl`, THE SYSTEM SHALL apply `dir="rtl"`
to the elements that show that pack's phrase and need text, so a right to left script (for example
Urdu or Arabic, not shipped yet) renders correctly once such a pack exists. English and Hindi both
set `rtl: false` today, so this requirement changes no visible behaviour until an RTL pack is added.

---

## R7. Correctness properties (implemented as property tests, see design.md)

**R7.1** WHEN any installed pack is checked, THE SYSTEM SHALL confirm it has every string key
required by R1.1, for every value of every randomly generated pack shape the property test
constructs, not only the two shipped packs.

**R7.2** WHEN any installed pack is checked, THE SYSTEM SHALL confirm its emergency sentence and
title are never empty after trimming, for every pack the property test constructs.

**R7.3** WHEN the speaker's language is changed to any other installed pack, for any starting
profile the property test constructs, THE SYSTEM SHALL confirm every profile field other than
`language` is unchanged by the switch.

**R7.4** WHEN the phrase bank of any installed pack is checked against every other installed pack,
THE SYSTEM SHALL confirm the sets of phrase ids are equal, for every pair of packs the property
test constructs from the installed set.
