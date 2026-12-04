/**
 * registry.ts
 * Every installed language pack, in one place (language-packs spec, task 4). Adding a language is
 * registering its pack here, not a code change anywhere else in the app (R5.1).
 */
import { bn } from './bn.ts'
import { en } from './en.ts'
import { hi } from './hi.ts'
import type { LanguagePack } from './types.ts'

export const LANGUAGE_PACKS: Record<string, LanguagePack> = { en, hi, bn }

/** The pack for a language code, or the English pack when the code is not installed. Never
 * throws: a bad or old saved language value must not crash the board. */
export function packFor(code: string): LanguagePack {
  return LANGUAGE_PACKS[code] ?? en
}

export function installedLanguageCodes(): string[] {
  return Object.keys(LANGUAGE_PACKS)
}
