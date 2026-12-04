/**
 * migrate.ts
 * Moves what older versions kept in localStorage (settings, speaker details, phrase use counts)
 * into the version 2 profile, and upgrades a version 1 profile record. Pure functions: this file
 * reads the legacy entries it is given and never deletes anything. Deleting the old entries is
 * the profile store's job, and only after the new profile has been written and read back.
 */
import { listOf, parseDeviceSettings, parseLanguage, parseLegacySpeaker, parseProfile, parseStringList, parseUsage, MAX_LIST_ITEMS } from './settingsSchema.ts'
import type { SpeakerProfile } from './profile.ts'

export const LEGACY_SETTINGS_KEY = 'planchette:settings:v1'
export const LEGACY_SPEAKER_KEY = 'planchette:speaker:v1'
export const LEGACY_USAGE_KEY = 'planchette:usage:v1'
export const LEGACY_KEYS = [LEGACY_SETTINGS_KEY, LEGACY_SPEAKER_KEY, LEGACY_USAGE_KEY] as const
export type LegacyKey = (typeof LEGACY_KEYS)[number]

/** The parsed JSON of each legacy entry, or undefined when the entry is missing or could not be read. */
export interface LegacyValues {
  settings?: unknown
  speaker?: unknown
  usage?: unknown
}

export interface LegacyRead {
  values: LegacyValues
  /** Keys that exist and parsed as JSON. Only these are ever deleted. */
  readable: LegacyKey[]
  /** Keys that exist but could not be read or parsed. They are kept and reported. */
  unreadable: LegacyKey[]
}

/** Reads the three legacy entries. Never throws and never changes storage. */
export function readLegacy(storage: Pick<Storage, 'getItem'> | null): LegacyRead {
  const out: LegacyRead = { values: {}, readable: [], unreadable: [] }
  if (!storage) return out
  const fields: [LegacyKey, keyof LegacyValues][] = [
    [LEGACY_SETTINGS_KEY, 'settings'],
    [LEGACY_SPEAKER_KEY, 'speaker'],
    [LEGACY_USAGE_KEY, 'usage'],
  ]
  for (const [key, field] of fields) {
    let raw: string | null
    try {
      raw = storage.getItem(key)
    } catch {
      out.unreadable.push(key)
      continue
    }
    if (raw === null) continue
    try {
      out.values[field] = JSON.parse(raw) as unknown
      out.readable.push(key)
    } catch {
      out.unreadable.push(key)
    }
  }
  return out
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Items of `first`, then items of `second` that are not already there. */
function union(first: string[], second: string[]): string[] {
  const seen = new Set(first)
  const out = [...first]
  for (const item of second) {
    if (!seen.has(item)) {
      seen.add(item)
      out.push(item)
    }
  }
  return out.slice(0, MAX_LIST_ITEMS)
}

/**
 * Builds the profile to use at start up.
 *
 * - `stored` is whatever the profile store held: null, a version 1 record, or a version 2 record.
 * - A version 2 record that already migrated is returned as it is, so stale legacy entries never
 *   overwrite later edits, and running this twice gives the same result.
 * - Otherwise valid legacy values win over defaults. A corrupt or missing entry falls back for
 *   that field only. Version 1 fields that nothing used (name, usualPhrases) are kept: the
 *   phrases are merged with the legacy ones, legacy first, without duplicates.
 */
export function migrate(stored: unknown, legacy: LegacyValues): SpeakerProfile {
  const base = parseProfile(stored)
  if (base.migratedFromLocalStorage) return base

  const next: SpeakerProfile = { ...base, migratedFromLocalStorage: true }

  if (isObject(legacy.settings)) {
    next.settings = parseDeviceSettings(legacy.settings)
    next.language = parseLanguage(legacy.settings['language'])
  }

  if (isObject(legacy.speaker)) {
    const speaker = parseLegacySpeaker(legacy.speaker)
    if (speaker.name) next.name = speaker.name
    next.people = parseStringList(listOf(speaker.people))
    next.likes = parseStringList(listOf(speaker.likes))
    next.usualPhrases = union(parseStringList(listOf(speaker.phrases)), base.usualPhrases)
  }

  if (isObject(legacy.usage)) {
    const usage = { ...base.usage }
    for (const [id, count] of Object.entries(parseUsage(legacy.usage))) {
      usage[id] = Math.max(usage[id] ?? 0, count)
    }
    next.usage = usage
  }

  return next
}
