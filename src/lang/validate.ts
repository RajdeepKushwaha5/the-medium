/**
 * validate.ts
 * Structural checks a language pack must pass before it is offered as a language choice
 * (language-packs spec, task 5). Pure functions: no DOM, no storage, so they can run at test time
 * and at render time in Settings.
 */
import type { PhraseId, QuickNeedId } from '@/suggest/phrases.ts'
import type { LanguagePack } from './types.ts'

export interface PackIssue {
  pack: string
  field: string
  message: string
}

/** R1.1, R1.2, R1.4, R3.1: every required phrase id and need id is present, and the emergency
 * title and sentence are non-empty after trimming. Checked against one pack with no other pack to
 * compare to; R1.3's cross-pack check is validateRegistryConsistency below. */
export function validatePack(
  pack: LanguagePack,
  requiredPhraseIds: readonly PhraseId[],
  requiredNeedIds: readonly QuickNeedId[],
): PackIssue[] {
  const issues: PackIssue[] = []
  const issue = (field: string, message: string): void => {
    issues.push({ pack: pack.code, field, message })
  }

  for (const id of requiredPhraseIds) {
    const text = pack.phrases[id]
    if (typeof text !== 'string' || text.trim().length === 0) {
      issue(`phrases.${id}`, `missing or empty phrase text for "${id}"`)
    }
  }
  for (const id of requiredNeedIds) {
    const label = pack.needLabels[id]
    if (typeof label !== 'string' || label.trim().length === 0) {
      issue(`needLabels.${id}`, `missing or empty need label for "${id}"`)
    }
  }
  if (pack.emergencySentence.trim().length === 0) {
    issue('emergencySentence', 'the emergency call for help must not be empty (R3.1)')
  }
  if (pack.emergencyTitle.trim().length === 0) {
    issue('emergencyTitle', 'the emergency alert title must not be empty (R3.1)')
  }
  if (pack.emergencyInstruction.trim().length === 0) {
    issue('emergencyInstruction', 'the emergency alert instruction must not be empty (R3.1)')
  }
  return issues
}

/** R1.3: every installed pack has exactly the same set of phrase ids as every other one. */
export function validateRegistryConsistency(packs: Record<string, LanguagePack>): PackIssue[] {
  const codes = Object.keys(packs)
  if (codes.length < 2) return []
  const issues: PackIssue[] = []
  const firstCode = codes[0] as string
  const firstIds = new Set(Object.keys(packs[firstCode] as LanguagePack).length > 0 ? Object.keys((packs[firstCode] as LanguagePack).phrases) : [])
  for (const code of codes.slice(1)) {
    const ids = new Set(Object.keys((packs[code] as LanguagePack).phrases))
    const missingFromThis = [...firstIds].filter((id) => !ids.has(id))
    const extraInThis = [...ids].filter((id) => !firstIds.has(id))
    if (missingFromThis.length > 0) {
      issues.push({ pack: code, field: 'phrases', message: `missing phrase ids present in "${firstCode}": ${missingFromThis.join(', ')}` })
    }
    if (extraInThis.length > 0) {
      issues.push({ pack: code, field: 'phrases', message: `extra phrase ids not present in "${firstCode}": ${extraInThis.join(', ')}` })
    }
  }
  return issues
}
