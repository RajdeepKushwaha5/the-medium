import { describe, expect, it } from 'vitest'
import {
  LEGACY_KEYS,
  LEGACY_SETTINGS_KEY,
  LEGACY_SPEAKER_KEY,
  LEGACY_USAGE_KEY,
  migrate,
  readLegacy,
  type LegacyValues,
} from './migrate.ts'
import { DEFAULT_DEVICE_SETTINGS, defaultProfile } from './settingsSchema.ts'

const CALIBRATION = {
  pointer: { yawLeft: -10, yawRight: 10, pitchTop: -8, pitchBottom: 8 },
  neutralYaw: 0,
  neutralPitch: 0,
  naturalBlinkDurationMs: 200,
  longBlinkThresholdMs: 400,
  openEyeBaseline: 0,
  blinkClosedThreshold: 0.5,
}

const LEGACY_SETTINGS = {
  mode: 'longBlink',
  dwellMs: 1700,
  scanMs: 2200,
  language: 'hi',
  voiceURI: 'hindi-voice',
  speechRate: 1.2,
  cloudSuggestions: false,
  listening: false,
  emergencyTrigger: 'eyesClosed',
  chime: false,
  debug: true,
}
const LEGACY_SPEAKER = {
  name: 'Ravi',
  people: 'Asha (daughter), Dr Mehta',
  likes: 'cricket, masala chai',
  phrases: 'Put the cricket on!\nWhere is Asha?',
}
const LEGACY_USAGE = { pain: 3, water: 5 }

function storageOf(entries: Record<string, string>): Pick<Storage, 'getItem'> {
  return { getItem: (key) => entries[key] ?? null }
}

describe('readLegacy', () => {
  it('reads all three entries', () => {
    const read = readLegacy(
      storageOf({
        [LEGACY_SETTINGS_KEY]: JSON.stringify(LEGACY_SETTINGS),
        [LEGACY_SPEAKER_KEY]: JSON.stringify(LEGACY_SPEAKER),
        [LEGACY_USAGE_KEY]: JSON.stringify(LEGACY_USAGE),
      }),
    )
    expect(read.values).toEqual({ settings: LEGACY_SETTINGS, speaker: LEGACY_SPEAKER, usage: LEGACY_USAGE })
    expect(read.readable).toEqual([...LEGACY_KEYS])
    expect(read.unreadable).toEqual([])
  })

  it('reports a missing entry as neither readable nor unreadable', () => {
    const read = readLegacy(storageOf({ [LEGACY_USAGE_KEY]: '{}' }))
    expect(read.readable).toEqual([LEGACY_USAGE_KEY])
    expect(read.unreadable).toEqual([])
    expect(read.values.settings).toBeUndefined()
  })

  it('reports corrupt JSON as unreadable so it is kept', () => {
    const read = readLegacy(storageOf({ [LEGACY_SETTINGS_KEY]: '{not json', [LEGACY_USAGE_KEY]: '{"a":1}' }))
    expect(read.unreadable).toEqual([LEGACY_SETTINGS_KEY])
    expect(read.readable).toEqual([LEGACY_USAGE_KEY])
    expect(read.values.settings).toBeUndefined()
  })

  it('does not throw when storage throws, and treats the entry as unreadable', () => {
    const read = readLegacy({
      getItem: () => {
        throw new Error('SecurityError')
      },
    })
    expect(read.readable).toEqual([])
    expect(read.unreadable).toHaveLength(3)
  })

  it('copes with no storage at all', () => {
    expect(readLegacy(null)).toEqual({ values: {}, readable: [], unreadable: [] })
  })
})

describe('migrate from nothing', () => {
  it('gives defaults, marked as migrated', () => {
    expect(migrate(null, {})).toEqual({ ...defaultProfile(), migratedFromLocalStorage: true })
  })
})

describe('migrate legacy localStorage values (R24.4)', () => {
  const all: LegacyValues = { settings: LEGACY_SETTINGS, speaker: LEGACY_SPEAKER, usage: LEGACY_USAGE }

  it('moves every value into the profile', () => {
    const profile = migrate(null, all)
    expect(profile.settings).toEqual({
      mode: 'longBlink',
      dwellMs: 1700,
      scanMs: 2200,
      voiceURI: 'hindi-voice',
      speechRate: 1.2,
      cloudSuggestions: false,
      listening: false,
      emergencyTrigger: 'eyesClosed',
      chime: false,
      debug: true,
    })
    expect(profile.name).toBe('Ravi')
    expect(profile.people).toEqual(['Asha (daughter)', 'Dr Mehta'])
    expect(profile.likes).toEqual(['cricket', 'masala chai'])
    expect(profile.usualPhrases).toEqual(['Put the cricket on!', 'Where is Asha?'])
    expect(profile.usage).toEqual(LEGACY_USAGE)
    expect(profile.migratedFromLocalStorage).toBe(true)
    expect(profile.legacyKeysCleared).toBe(false)
  })

  it('puts the legacy language in profile.language, once', () => {
    const profile = migrate(null, all)
    expect(profile.language).toBe('hi')
    expect('language' in profile.settings).toBe(false)
  })

  it('migrates settings alone when the other entries are missing', () => {
    const profile = migrate(null, { settings: LEGACY_SETTINGS })
    expect(profile.settings.mode).toBe('longBlink')
    expect(profile.name).toBe('')
    expect(profile.usage).toEqual({})
  })

  it('keeps valid settings when the speaker entry is damaged', () => {
    const profile = migrate(null, { settings: LEGACY_SETTINGS, speaker: 'corrupt', usage: LEGACY_USAGE })
    expect(profile.settings.chime).toBe(false)
    expect(profile.usage).toEqual(LEGACY_USAGE)
    expect(profile.name).toBe('')
    expect(profile.people).toEqual([])
  })

  it('ignores a corrupt settings entry and keeps the speaker', () => {
    const profile = migrate(null, { settings: ['bad'], speaker: LEGACY_SPEAKER })
    expect(profile.settings).toEqual(DEFAULT_DEVICE_SETTINGS)
    expect(profile.name).toBe('Ravi')
  })

  it('drops usage counts that are not numbers and keeps the rest', () => {
    const profile = migrate(null, { usage: { pain: 2, water: 'many', toilet: -4 } })
    expect(profile.usage).toEqual({ pain: 2 })
  })

  it('clamps out of range settings instead of rejecting them', () => {
    const profile = migrate(null, { settings: { ...LEGACY_SETTINGS, dwellMs: 99999 } })
    expect(profile.settings.dwellMs).toBe(3000)
  })

  it('does not trim what somebody typed into the old text fields', () => {
    const long = 'x'.repeat(1500)
    const profile = migrate(null, { speaker: { ...LEGACY_SPEAKER, phrases: long } })
    expect(profile.usualPhrases).toEqual([long])
  })
})

describe('migrate a version 1 profile record (R24.4)', () => {
  const v1 = { name: 'Old name', language: 'hi', calibration: CALIBRATION, usualPhrases: ['Hello there'] }

  it('keeps calibration, name, language and phrases when there is no legacy data', () => {
    const profile = migrate(v1, {})
    expect(profile.calibration).toEqual(CALIBRATION)
    expect(profile.name).toBe('Old name')
    expect(profile.language).toBe('hi')
    expect(profile.usualPhrases).toEqual(['Hello there'])
    expect(profile.version).toBe(2)
  })

  it('keeps the calibration when legacy settings arrive too', () => {
    const profile = migrate(v1, { settings: LEGACY_SETTINGS, speaker: LEGACY_SPEAKER })
    expect(profile.calibration).toEqual(CALIBRATION)
    expect(profile.name).toBe('Ravi')
    expect(profile.language).toBe('hi')
  })

  it('merges phrases, legacy first, without duplicates', () => {
    const profile = migrate(
      { ...v1, usualPhrases: ['Where is Asha?', 'Hello there'] },
      { speaker: LEGACY_SPEAKER },
    )
    expect(profile.usualPhrases).toEqual(['Put the cricket on!', 'Where is Asha?', 'Hello there'])
  })

  it('keeps the v1 name when the legacy speaker has no name', () => {
    const profile = migrate(v1, { speaker: { ...LEGACY_SPEAKER, name: '' } })
    expect(profile.name).toBe('Old name')
  })
})

describe('migrate is safe to repeat (R24.5)', () => {
  const all: LegacyValues = { settings: LEGACY_SETTINGS, speaker: LEGACY_SPEAKER, usage: LEGACY_USAGE }

  it('running twice gives the same profile', () => {
    const once = migrate(null, all)
    const twice = migrate(JSON.parse(JSON.stringify(once)), all)
    expect(twice).toEqual(once)
  })

  it('does not let stale legacy entries overwrite later edits', () => {
    const once = migrate(null, all)
    const edited = { ...once, settings: { ...once.settings, debug: false }, name: 'Renamed', usage: { pain: 99 } }
    const again = migrate(edited, all)
    expect(again).toEqual(edited)
  })

  it('does not touch the storage it reads from', () => {
    const entries: Record<string, string> = { [LEGACY_SETTINGS_KEY]: JSON.stringify(LEGACY_SETTINGS) }
    const before = JSON.stringify(entries)
    const storage = storageOf(entries)
    migrate(null, readLegacy(storage).values)
    expect(JSON.stringify(entries)).toBe(before)
  })

  it('takes the larger usage count when both sides have one', () => {
    const base = { ...defaultProfile(), usage: { pain: 10, water: 1 } }
    const profile = migrate(base, { usage: { pain: 3, water: 5, toilet: 2 } })
    expect(profile.usage).toEqual({ pain: 10, water: 5, toilet: 2 })
  })
})
