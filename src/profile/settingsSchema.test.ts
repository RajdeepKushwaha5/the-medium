import { describe, expect, it } from 'vitest'
import { installedLanguageCodes } from '@/lang/registry.ts'
import {
  DEFAULT_DEVICE_SETTINGS,
  defaultProfile,
  listOf,
  MAX_LIST_ITEMS,
  parseCalibration,
  parseDeviceSettings,
  parseLanguage,
  parseLegacySpeaker,
  parseProfile,
  parseSettings,
  parseStringList,
  parseUsage,
} from './settingsSchema.ts'

const CALIBRATION = {
  pointer: { yawLeft: -10, yawRight: 10, pitchTop: -8, pitchBottom: 8 },
  neutralYaw: 0.5,
  neutralPitch: -0.5,
  naturalBlinkDurationMs: 180,
  longBlinkThresholdMs: 450,
  openEyeBaseline: 0.1,
  blinkClosedThreshold: 0.55,
}

describe('parseDeviceSettings and parseSettings', () => {
  it('returns the defaults for nothing, a number, or an array', () => {
    expect(parseDeviceSettings(null)).toEqual(DEFAULT_DEVICE_SETTINGS)
    expect(parseDeviceSettings(7)).toEqual(DEFAULT_DEVICE_SETTINGS)
    expect(parseDeviceSettings([1, 2])).toEqual(DEFAULT_DEVICE_SETTINGS)
  })

  it('keeps valid values', () => {
    const input = {
      mode: 'longBlink',
      dwellMs: 1800,
      scanMs: 2000,
      voiceURI: 'voice-1',
      speechRate: 1.1,
      cloudSuggestions: false,
      listening: false,
      emergencyTrigger: 'eyesClosed',
      chime: false,
      debug: true,
    }
    expect(parseDeviceSettings(input)).toEqual(input)
  })

  it('clamps numbers that are out of range', () => {
    expect(parseDeviceSettings({ dwellMs: 1, scanMs: 99999, speechRate: 9 })).toMatchObject({
      dwellMs: 500,
      scanMs: 4000,
      speechRate: 1.4,
    })
  })

  it('falls back per field for unknown enum values and wrong types', () => {
    expect(parseDeviceSettings({ mode: 'telepathy', emergencyTrigger: 'shout', dwellMs: 'slow', chime: 'yes', voiceURI: 5 })).toEqual(
      DEFAULT_DEVICE_SETTINGS,
    )
  })

  it('does not lose valid fields next to a bad one', () => {
    expect(parseDeviceSettings({ mode: 'telepathy', chime: false, debug: true })).toMatchObject({ mode: 'dwell', chime: false, debug: true })
  })

  it('reads the language only in parseSettings', () => {
    expect(parseSettings({ language: 'hi' }).language).toBe('hi')
    expect(parseSettings({ language: 'fr' }).language).toBe('en')
    expect('language' in parseDeviceSettings({ language: 'hi' })).toBe(false)
  })
})

describe('parseLanguage (language-packs R5.1: any installed pack code is valid)', () => {
  it('accepts every code the registry has installed today', () => {
    for (const code of installedLanguageCodes()) expect(parseLanguage(code)).toBe(code)
    expect(installedLanguageCodes().sort()).toEqual(['bn', 'en', 'hi'])
  })

  it('falls back to English for a code that is not installed, such as a future Tamil pack not added yet', () => {
    expect(parseLanguage('ta')).toBe('en')
    expect(parseLanguage('xx')).toBe('en')
  })

  it('falls back to English for anything that is not a string', () => {
    expect(parseLanguage(null)).toBe('en')
    expect(parseLanguage(5)).toBe('en')
    expect(parseLanguage(undefined)).toBe('en')
  })
})

describe('listOf and parseStringList', () => {
  it('splits on commas and new lines and trims', () => {
    expect(listOf(' Asha (daughter) , Ravi\nSunil,, ')).toEqual(['Asha (daughter)', 'Ravi', 'Sunil'])
    expect(listOf('')).toEqual([])
  })

  it('keeps only non empty strings, trimmed', () => {
    expect(parseStringList(['a ', '', '  ', 5, null, 'b'])).toEqual(['a', 'b'])
    expect(parseStringList('not a list')).toEqual([])
  })

  it('limits the number of items', () => {
    const many = Array.from({ length: 150 }, (_, i) => `item ${i}`)
    expect(parseStringList(many)).toHaveLength(MAX_LIST_ITEMS)
  })
})

describe('parseLegacySpeaker', () => {
  it('reads the four text fields and cuts them at the old limits', () => {
    const speaker = parseLegacySpeaker({ name: 'n'.repeat(100), people: 'p'.repeat(500), likes: 'l', phrases: 'x'.repeat(2500) })
    expect(speaker.name).toHaveLength(60)
    expect(speaker.people).toHaveLength(400)
    expect(speaker.likes).toBe('l')
    expect(speaker.phrases).toHaveLength(2000)
  })

  it('gives empty strings for anything else', () => {
    expect(parseLegacySpeaker('oops')).toEqual({ name: '', people: '', likes: '', phrases: '' })
    expect(parseLegacySpeaker({ name: 5 })).toEqual({ name: '', people: '', likes: '', phrases: '' })
  })
})

describe('parseUsage', () => {
  it('keeps finite non negative numbers only', () => {
    expect(parseUsage({ a: 3, b: -1, c: 'x', d: Infinity, e: 0, f: NaN })).toEqual({ a: 3, e: 0 })
    expect(parseUsage(null)).toEqual({})
    expect(parseUsage([1])).toEqual({})
  })
})

describe('parseCalibration', () => {
  it('accepts a complete record', () => {
    expect(parseCalibration(CALIBRATION)).toEqual(CALIBRATION)
  })

  it('drops a record with a missing or non finite number', () => {
    expect(parseCalibration({ ...CALIBRATION, blinkClosedThreshold: 'x' })).toBeNull()
    expect(parseCalibration({ ...CALIBRATION, pointer: { yawLeft: 1 } })).toBeNull()
    expect(parseCalibration({ ...CALIBRATION, neutralYaw: Infinity })).toBeNull()
    expect(parseCalibration(null)).toBeNull()
  })
})

describe('parseProfile', () => {
  it('gives the default profile for nothing', () => {
    expect(parseProfile(null)).toEqual(defaultProfile())
    expect(parseProfile('junk')).toEqual(defaultProfile())
  })

  it('reads a version 1 record without losing calibration, name, language or phrases', () => {
    const v1 = { name: 'Ravi', language: 'hi', calibration: CALIBRATION, usualPhrases: ['Put the cricket on!'] }
    expect(parseProfile(v1)).toEqual({
      ...defaultProfile(),
      name: 'Ravi',
      language: 'hi',
      calibration: CALIBRATION,
      usualPhrases: ['Put the cricket on!'],
    })
  })

  it('round trips a full version 2 profile', () => {
    const full = {
      ...defaultProfile(),
      name: 'Ravi',
      language: 'hi' as const,
      people: ['Asha (daughter)'],
      likes: ['cricket'],
      usualPhrases: ['a', 'b'],
      calibration: CALIBRATION,
      usage: { pain: 2 },
      settings: { ...DEFAULT_DEVICE_SETTINGS, mode: 'glance' as const, debug: true },
      migratedFromLocalStorage: true,
      legacyKeysCleared: true,
    }
    expect(parseProfile(JSON.parse(JSON.stringify(full)))).toEqual(full)
  })

  it('validates each field on its own', () => {
    const parsed = parseProfile({ name: 5, language: 'fr', people: 'x', calibration: { junk: true }, usage: { a: 'b', c: 2 }, settings: { mode: 'x', chime: false } })
    expect(parsed.name).toBe('')
    expect(parsed.language).toBe('en')
    expect(parsed.people).toEqual([])
    expect(parsed.calibration).toBeNull()
    expect(parsed.usage).toEqual({ c: 2 })
    expect(parsed.settings.mode).toBe('dwell')
    expect(parsed.settings.chime).toBe(false)
  })

  it('always says version 2 and returns a fresh object each time', () => {
    expect(parseProfile({ version: 1 }).version).toBe(2)
    expect(defaultProfile()).not.toBe(defaultProfile())
    expect(defaultProfile().settings).not.toBe(defaultProfile().settings)
  })
})
