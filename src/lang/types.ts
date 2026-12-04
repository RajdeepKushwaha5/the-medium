/**
 * types.ts
 * The shape every language pack must have (language-packs spec, R1.1). A pack supplies every
 * string The Medium needs for one language: the offline phrase bank, quick needs, the emergency
 * alert, speech recognition and synthesis tags, word prediction, text direction and a font note.
 *
 * Nothing outside src/lang defines a hardcoded per-language string after this spec (see
 * structure.md and src/test/boundaries.language.test.ts).
 */
import type { PhraseId, QuickNeedId } from '@/suggest/phrases.ts'

export interface LanguagePack {
  /** The key used everywhere as `Language`, for example 'en', 'hi'. Matches Settings and the profile. */
  code: string
  /** What a caregiver reads in the language choice, for example "English", "हिंदी". */
  displayName: string
  /** Text direction for elements that show this pack's phrase and need text (R6.1). */
  direction: 'ltr' | 'rtl'
  /** Speech recognition language tag, for example 'en-IN'. */
  recognitionTag: string
  /** Speech synthesis tag preference order, most specific first. */
  synthesisTags: readonly string[]
  /** One phrase per PhraseId: the offline suggestion bank's text in this language. */
  phrases: Record<PhraseId, string>
  /** One label per quick need id: the short word shown on the tile. */
  needLabels: Record<QuickNeedId, string>
  /** The emergency alert's spoken call for help. Never empty (R3.1). */
  emergencySentence: string
  /** The emergency alert's title, for example "HELP NEEDED". Never empty (R3.1). */
  emergencyTitle: string
  /** The emergency alert's instruction line, read by a screen reader. Never empty (R3.1). */
  emergencyInstruction: string
  /** Word prediction's common word list for this language. */
  commonWords: readonly string[]
  /** A note for the font loading step: which loaded font family covers this script, or null when
   * the body font already covers it. Not code; a fact for steering and build decisions to read. */
  fontNote: string | null
}
