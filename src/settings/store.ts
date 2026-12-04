/**
 * store.ts
 * Hooks over the profile for the caregiver settings and the speaker's details. Nothing is saved
 * here: every change goes to `profileStore` (src/profile), which owns the saving, the migration
 * from the old localStorage entries, and the fallback when storage is blocked.
 */
import { useSyncExternalStore } from 'react'
import { profileStore } from '@/profile/profileStore.ts'
import {
  DEFAULT_SETTINGS,
  MAX_NAME_CHARS,
  MAX_SCAN_MS,
  MIN_SCAN_MS,
  listOf,
  parseSettings,
  parseStringList,
  type Language,
  type Settings,
  type SpeakerData,
} from '@/profile/settingsSchema.ts'
import type { DeviceSettings } from '@/profile/settingsSchema.ts'

export { DEFAULT_SETTINGS, MAX_SCAN_MS, MIN_SCAN_MS, listOf, parseSettings }
export type { Language, Settings, SpeakerData }

// The views are rebuilt only when the profile fields they read change, so React sees a stable
// object between unrelated profile updates (usage counts, calibration).
let settingsView: { device: DeviceSettings; language: Language; value: Settings } | null = null

function readSettings(): Settings {
  const p = profileStore.get()
  if (settingsView && settingsView.device === p.settings && settingsView.language === p.language) return settingsView.value
  const value: Settings = { ...p.settings, language: p.language }
  settingsView = { device: p.settings, language: p.language, value }
  return value
}

let speakerView: { source: unknown[]; value: SpeakerData } | null = null

function readSpeaker(): SpeakerData {
  const p = profileStore.get()
  const source = [p.name, p.language, p.people, p.likes, p.usualPhrases]
  if (speakerView && speakerView.source.every((item, i) => item === source[i])) return speakerView.value
  const value: SpeakerData = { name: p.name, language: p.language, people: p.people, likes: p.likes, usualPhrases: p.usualPhrases }
  speakerView = { source, value }
  return value
}

/** The settings, with the same get, set and subscribe the app already uses. Changes are validated, then saved by the profile. */
export const settingsStore = {
  get: readSettings,
  set(patch: Partial<Settings>): void {
    const { language, ...settings } = parseSettings({ ...readSettings(), ...patch })
    profileStore.update({ settings, language })
  },
  subscribe: profileStore.subscribe,
}

export function updateSettings(patch: Partial<Settings>): void {
  settingsStore.set(patch)
}

export function useSettings(): Settings {
  return useSyncExternalStore(profileStore.subscribe, readSettings, readSettings)
}

export function useSpeaker(): SpeakerData {
  return useSyncExternalStore(profileStore.subscribe, readSpeaker, readSpeaker)
}

export type SpeakerPatch = Partial<Pick<SpeakerData, 'name' | 'people' | 'likes' | 'usualPhrases'>>

/** Changes the speaker's details in the profile. Lists are cleaned: trimmed, no empty items. */
export function updateSpeaker(patch: SpeakerPatch): void {
  const next: SpeakerPatch = {}
  if (patch.name !== undefined) next.name = patch.name.slice(0, MAX_NAME_CHARS)
  if (patch.people !== undefined) next.people = parseStringList(patch.people)
  if (patch.likes !== undefined) next.likes = parseStringList(patch.likes)
  if (patch.usualPhrases !== undefined) next.usualPhrases = parseStringList(patch.usualPhrases)
  profileStore.update(next)
}
