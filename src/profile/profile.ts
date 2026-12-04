/**
 * profile.ts
 * The speaker profile: the single source of truth for everything The Medium saves on this device
 * (speaker details, settings, phrase use counts, calibration). Saved in IndexedDB; see
 * profileStore.ts for the store and the writer, migrate.ts for the move from older versions.
 * Only src/profile touches IndexedDB or localStorage (structure.md).
 */
import type { PointerCalibration } from '@/input/pointer.ts'
import { profileStore } from './profileStore.ts'
import type { DeviceSettings, Language } from './settingsSchema.ts'

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
export interface CalibrationData {
  /** Calibration-driven direction anchors for pointer mapping. */
  pointer: PointerCalibration
  /** Yaw at the centre dot (neutral pose). */
  neutralYaw: number
  /** Pitch at the centre dot (neutral pose). */
  neutralPitch: number
  /** Median of passively observed natural blinks during calibration. */
  naturalBlinkDurationMs: number
  /** max(400, 2 * naturalBlinkDurationMs) */
  longBlinkThresholdMs: number
  /** Typical blendshape score with eyes open (can be > 0 for droopy eyelids). */
  openEyeBaseline: number
  /** Blendshape score above which the eye is treated as "closed". */
  blinkClosedThreshold: number
}

/** Schema version 2. Version 1 records (name, language, calibration, usualPhrases) are upgraded on load. */
export interface SpeakerProfile {
  version: 2
  // Speaker data: the only definition of it.
  name: string
  language: Language
  /** People in their life, e.g. "Asha (daughter)". */
  people: string[]
  /** Things they like, e.g. "cricket". */
  likes: string[]
  /** Things they often say. */
  usualPhrases: string[]
  // Learned and device data.
  calibration: CalibrationData | null
  /** Phrase id to the number of times it was chosen. */
  usage: Record<string, number>
  settings: DeviceSettings
  // Migration bookkeeping.
  /** The old localStorage entries were read into this profile. */
  migratedFromLocalStorage: boolean
  /** The old localStorage entries were deleted, after the profile was written and read back. */
  legacyKeysCleared: boolean
}

export type { DeviceSettings, Language } from './settingsSchema.ts'
export { profileStore } from './profileStore.ts'

// ---------------------------------------------------------------------------
// Calibration
// ---------------------------------------------------------------------------
/** The saved calibration, or null. Waits for the profile to load first. */
export async function loadCalibration(): Promise<CalibrationData | null> {
  await profileStore.hydrate()
  return profileStore.get().calibration
}

/** Saves the calibration and resolves once it is written. Rejects when nothing could be saved. */
export async function saveCalibration(calibration: CalibrationData): Promise<void> {
  profileStore.update({ calibration })
  await profileStore.flush()
}
