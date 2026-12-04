/**
 * settingsSchema.ts
 * The shape of everything The Medium saves, and the validators that turn whatever was stored
 * (an old version, a hand edited value, a corrupt entry) into a safe value. Every field is
 * checked on its own, so one bad value falls back to its default and never costs the rest.
 * No DOM, no storage: pure functions.
 */
import { DEFAULT_DWELL_MS, MAX_DWELL_MS, MIN_DWELL_MS, type GestureMode } from '@/input/gestures.ts'
import { installedLanguageCodes } from '@/lang/registry.ts'
import type { EmergencyTrigger } from '@/safety/emergency.ts'
import type { CalibrationData, SpeakerProfile } from './profile.ts'

/**
 * A plain string, not a fixed union: any key present in the language pack registry is a valid
 * language (language-packs spec, R5.1). This widening, not narrowing, is why every existing
 * `Language`-typed call site keeps compiling unchanged: 'en' | 'hi' was already assignable to
 * `string`, and nothing here required the narrower type.
 */
export type Language = string

/** Caregiver and device preferences. The speaker's language lives on the profile, once. */
export interface DeviceSettings {
  mode: GestureMode
  dwellMs: number
  scanMs: number
  voiceURI: string | null
  speechRate: number
  cloudSuggestions: boolean
  listening: boolean
  emergencyTrigger: EmergencyTrigger
  chime: boolean
  debug: boolean
}

/** What the app reads: the device settings plus the language from the profile. */
export interface Settings extends DeviceSettings {
  language: Language
}

/** The speaker details the board and the suggestion pipeline use. */
export type SpeakerData = Pick<SpeakerProfile, 'name' | 'language' | 'people' | 'likes' | 'usualPhrases'>

export const MIN_SCAN_MS = 600
export const MAX_SCAN_MS = 4000
export const MIN_SPEECH_RATE = 0.6
export const MAX_SPEECH_RATE = 1.4
/** Longest speaker name. */
export const MAX_NAME_CHARS = 60
/**
 * Limits for saved lists. They are as wide as the old text fields (2000 characters), so a
 * migration never trims what somebody typed. The server shortens what it receives on its own.
 */
export const MAX_LIST_ITEMS = 100
export const MAX_LIST_ITEM_CHARS = 2000

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  mode: 'dwell',
  dwellMs: DEFAULT_DWELL_MS,
  scanMs: 1500,
  voiceURI: null,
  speechRate: 0.95,
  cloudSuggestions: true,
  listening: true,
  emergencyTrigger: 'lookUp',
  chime: true,
  debug: false,
}

export const DEFAULT_SETTINGS: Settings = { ...DEFAULT_DEVICE_SETTINGS, language: 'en' }

const MODES: GestureMode[] = ['dwell', 'longBlink', 'glance', 'switch']
const TRIGGERS: EmergencyTrigger[] = ['lookUp', 'eyesClosed', 'off']


export function defaultProfile(): SpeakerProfile {
  return {
    version: 2,
    name: '',
    language: 'en',
    people: [],
    likes: [],
    usualPhrases: [],
    calibration: null,
    usage: {},
    settings: { ...DEFAULT_DEVICE_SETTINGS },
    migratedFromLocalStorage: false,
    legacyKeysCleared: false,
  }
}

// ---------------------------------------------------------------------------
// Field validators
// ---------------------------------------------------------------------------
function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Splits a comma or newline separated field into trimmed, non empty items. */
export function listOf(field: string): string[] {
  return field
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

/** A saved list: strings only, trimmed, no empty items, within the limits. */
export function parseStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const clean = item.trim().slice(0, MAX_LIST_ITEM_CHARS)
    if (clean) out.push(clean)
    if (out.length >= MAX_LIST_ITEMS) break
  }
  return out
}

/** Any installed language pack's code is valid; anything else falls back to English (R5.1). This
 * is the one place a new pack becomes a valid saved value, with no change to the logic itself. */
export function parseLanguage(raw: unknown): Language {
  return typeof raw === 'string' && installedLanguageCodes().includes(raw) ? raw : 'en'
}

export function parseDeviceSettings(raw: unknown): DeviceSettings {
  const r = asObject(raw)
  const d = DEFAULT_DEVICE_SETTINGS
  return {
    mode: pick(r['mode'], MODES, d.mode),
    dwellMs: clamp(r['dwellMs'], MIN_DWELL_MS, MAX_DWELL_MS, d.dwellMs),
    scanMs: clamp(r['scanMs'], MIN_SCAN_MS, MAX_SCAN_MS, d.scanMs),
    voiceURI: typeof r['voiceURI'] === 'string' ? r['voiceURI'] : null,
    speechRate: clamp(r['speechRate'], MIN_SPEECH_RATE, MAX_SPEECH_RATE, d.speechRate),
    cloudSuggestions: bool(r['cloudSuggestions'], d.cloudSuggestions),
    listening: bool(r['listening'], d.listening),
    emergencyTrigger: pick(r['emergencyTrigger'], TRIGGERS, d.emergencyTrigger),
    chime: bool(r['chime'], d.chime),
    debug: bool(r['debug'], d.debug),
  }
}

/** Settings as the app reads them, and as the old `planchette:settings:v1` entry stored them (with `language`). */
export function parseSettings(raw: unknown): Settings {
  return { ...parseDeviceSettings(raw), language: parseLanguage(asObject(raw)['language']) }
}

/** The old `planchette:speaker:v1` entry: free text fields. */
export interface LegacySpeaker {
  name: string
  people: string
  likes: string
  phrases: string
}

export function parseLegacySpeaker(raw: unknown): LegacySpeaker {
  const r = asObject(raw)
  return {
    name: text(r['name'], MAX_NAME_CHARS),
    people: text(r['people'], 400),
    likes: text(r['likes'], 400),
    phrases: text(r['phrases'], 2000),
  }
}

/** Phrase use counts: phrase id to a count. Only finite, non negative numbers survive. */
export function parseUsage(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [id, count] of Object.entries(asObject(raw))) {
    if (finite(count) && count >= 0) out[id] = count
  }
  return out
}

/** A calibration record with every number present, or null. A damaged one is dropped, not guessed. */
export function parseCalibration(raw: unknown): CalibrationData | null {
  const r = asObject(raw)
  const p = asObject(r['pointer'])
  if (
    !finite(p['yawLeft']) ||
    !finite(p['yawRight']) ||
    !finite(p['pitchTop']) ||
    !finite(p['pitchBottom']) ||
    !finite(r['neutralYaw']) ||
    !finite(r['neutralPitch']) ||
    !finite(r['naturalBlinkDurationMs']) ||
    !finite(r['longBlinkThresholdMs']) ||
    !finite(r['openEyeBaseline']) ||
    !finite(r['blinkClosedThreshold'])
  ) {
    return null
  }
  return {
    pointer: { yawLeft: p['yawLeft'], yawRight: p['yawRight'], pitchTop: p['pitchTop'], pitchBottom: p['pitchBottom'] },
    neutralYaw: r['neutralYaw'],
    neutralPitch: r['neutralPitch'],
    naturalBlinkDurationMs: r['naturalBlinkDurationMs'],
    longBlinkThresholdMs: r['longBlinkThresholdMs'],
    openEyeBaseline: r['openEyeBaseline'],
    blinkClosedThreshold: r['blinkClosedThreshold'],
  }
}

/**
 * Turns whatever was stored into a version 2 profile. Accepts a version 2 record, an old version 1
 * record (name, language, calibration, usualPhrases), or nothing. Each field is validated alone.
 */
export function parseProfile(raw: unknown): SpeakerProfile {
  const r = asObject(raw)
  return {
    version: 2,
    name: text(r['name'], MAX_NAME_CHARS),
    language: parseLanguage(r['language']),
    people: parseStringList(r['people']),
    likes: parseStringList(r['likes']),
    usualPhrases: parseStringList(r['usualPhrases']),
    calibration: parseCalibration(r['calibration']),
    usage: parseUsage(r['usage']),
    settings: parseDeviceSettings(r['settings']),
    migratedFromLocalStorage: bool(r['migratedFromLocalStorage'], false),
    legacyKeysCleared: bool(r['legacyKeysCleared'], false),
  }
}
