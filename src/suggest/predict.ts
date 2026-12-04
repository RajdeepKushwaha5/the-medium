/**
 * predict.ts
 * Word prediction for the letter board: after each letter, four words. The ones
 * that start with what has been typed come first, then common words. Names and phrases from
 * the speaker's profile come first, because they are the words this person
 * actually needs.
 */

import { packFor } from '@/lang/registry.ts'
import type { Language } from '@/profile/settingsSchema.ts'

export const PREDICTION_COUNT = 4

/**
 * Always four words, so the letter board never shows an empty slot. Words that start with the
 * current partial word come first (the speaker's own words before the common ones). Any slots left
 * are filled with the speaker's other words, then the most common words. After a space, or with
 * nothing typed, that gives four likely next words. `language` picks which pack's common word
 * list fills the remaining slots (language-packs spec, task 7); it defaults to English so every
 * caller written before this spec keeps English behaviour unchanged (R2.1).
 */
export function predictWords(typed: string, personalWords: string[] = [], language: Language = 'en'): string[] {
  const parts = typed.toLowerCase().split(/\s+/)
  const partial = parts[parts.length - 1] ?? ''
  const seen = new Set<string>()
  const out: string[] = []
  const pool = [...personalWords.map((w) => w.toLowerCase()), ...packFor(language).commonWords]
  const take = (accept: (word: string) => boolean): void => {
    for (const word of pool) {
      if (out.length >= PREDICTION_COUNT) return
      if (seen.has(word) || word === partial || !accept(word)) continue
      seen.add(word)
      out.push(word)
    }
  }
  if (partial) take((word) => word.length > partial.length && word.startsWith(partial))
  take(() => true)
  return out
}/** Replaces the partial word at the end of the message with the chosen word, plus a space. */
export function completeWord(typed: string, word: string): string {
  const trimmedEnd = typed.replace(/\S*$/, '')
  return `${trimmedEnd}${word} `
}
