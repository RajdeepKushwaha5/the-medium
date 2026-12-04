import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProfileBackend } from './backends.ts'
import { LEGACY_KEYS, LEGACY_SETTINGS_KEY, LEGACY_SPEAKER_KEY, LEGACY_USAGE_KEY } from './migrate.ts'
import type { SpeakerProfile } from './profile.ts'
import { createProfileStore, hydrateWithTimeout, SAVE_DEBOUNCE_MS, stableStringify, type ProfileStore } from './profileStore.ts'
import { DEFAULT_DEVICE_SETTINGS, defaultProfile } from './settingsSchema.ts'

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------
interface BackendControl {
  data: unknown
  writes: SpeakerProfile[]
  failRead: boolean
  failWrite: boolean
  /** Reading fails once something has been written, to test a read back that cannot happen. */
  failReadAfterWrite: boolean
  /** A write that reports success and stores nothing. */
  dropWrites: boolean
  /** Changes what is stored, to test a read back that differs. */
  tamper?: (written: SpeakerProfile) => unknown
  delayRead?: Promise<void>
  delayWrite?: Promise<void>
}

function memoryBackend(kind: ProfileBackend['kind'], log: string[] = [], initial: unknown = null): { backend: ProfileBackend; state: BackendControl } {
  const state: BackendControl = {
    data: initial,
    writes: [],
    failRead: false,
    failWrite: false,
    failReadAfterWrite: false,
    dropWrites: false,
  }
  const backend: ProfileBackend = {
    kind,
    async read() {
      if (state.delayRead) await state.delayRead
      if (state.failRead || (state.failReadAfterWrite && state.writes.length > 0)) throw new Error(`${kind} read failed`)
      log.push(`${kind}:read`)
      return state.data === null ? null : (JSON.parse(JSON.stringify(state.data)) as unknown)
    },
    async write(profile) {
      if (state.failWrite) throw new Error(`${kind} write failed`)
      if (state.delayWrite) await state.delayWrite
      log.push(`${kind}:write`)
      state.writes.push(JSON.parse(JSON.stringify(profile)) as SpeakerProfile)
      if (!state.dropWrites) state.data = state.tamper ? state.tamper(profile) : JSON.parse(JSON.stringify(profile))
    },
  }
  return { backend, state }
}

function legacyStorage(entries: Record<string, string>, log: string[] = []) {
  const failRemove = new Set<string>()
  return {
    entries,
    failRemove,
    getItem: (key: string): string | null => entries[key] ?? null,
    removeItem: (key: string): void => {
      if (failRemove.has(key)) throw new Error(`cannot remove ${key}`)
      log.push(`remove:${key}`)
      delete entries[key]
    },
  }
}

const LEGACY_SETTINGS = { mode: 'longBlink', dwellMs: 1700, language: 'hi', chime: false, debug: true }
const LEGACY_SPEAKER = { name: 'Ravi', people: 'Asha (daughter), Dr Mehta', likes: 'cricket', phrases: 'Put the cricket on!\nWhere is Asha?' }
const LEGACY_USAGE = { pain: 3, water: 5 }

function allLegacy(): Record<string, string> {
  return {
    [LEGACY_SETTINGS_KEY]: JSON.stringify(LEGACY_SETTINGS),
    [LEGACY_SPEAKER_KEY]: JSON.stringify(LEGACY_SPEAKER),
    [LEGACY_USAGE_KEY]: JSON.stringify(LEGACY_USAGE),
  }
}

const CALIBRATION = {
  pointer: { yawLeft: -10, yawRight: 10, pitchTop: -8, pitchBottom: 8 },
  neutralYaw: 0,
  neutralPitch: 0,
  naturalBlinkDurationMs: 200,
  longBlinkThresholdMs: 400,
  openEyeBaseline: 0,
  blinkClosedThreshold: 0.5,
}

function setup(options: { stored?: unknown; legacy?: Record<string, string>; pageListeners?: boolean } = {}) {
  const log: string[] = []
  const primary = memoryBackend('indexedDB', log, options.stored ?? null)
  const fallback = memoryBackend('localStorage', log)
  const legacy = legacyStorage(options.legacy ?? {}, log)
  const warn = vi.fn()
  const store: ProfileStore = createProfileStore({
    primary: primary.backend,
    fallback: fallback.backend,
    legacyStorage: legacy,
    pageListeners: options.pageListeners ?? false,
    warn,
  })
  return { store, primary, fallback, legacy, warn, log }
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

// ---------------------------------------------------------------------------
// Loading and the writer
// ---------------------------------------------------------------------------
describe('hydrate', () => {
  it('starts a new install with the defaults and records that nothing needed migrating', async () => {
    const { store, primary } = setup()
    const result = await store.hydrate()
    expect(result).toEqual({ mode: 'indexedDB', migrated: false, legacyCleared: true })
    expect(store.isHydrated()).toBe(true)
    await store.flush()
    expect(primary.state.data).toMatchObject({ version: 2, migratedFromLocalStorage: true, legacyKeysCleared: true, name: '' })
  })

  it('loads a saved version 2 profile', async () => {
    const saved = { ...defaultProfile(), name: 'Ravi', language: 'hi', migratedFromLocalStorage: true, legacyKeysCleared: true }
    const { store } = setup({ stored: saved })
    await store.hydrate()
    expect(store.get().name).toBe('Ravi')
    expect(store.get().language).toBe('hi')
  })

  it('is safe to call many times and runs once', async () => {
    const { store, primary } = setup()
    const first = store.hydrate()
    const second = store.hydrate()
    expect(second).toBe(first)
    await first
    await store.hydrate()
    expect(primary.state.writes.length).toBeLessThanOrEqual(1)
  })

  it('notifies subscribers when it finishes and when something changes', async () => {
    const { store } = setup()
    const seen = vi.fn()
    store.subscribe(seen)
    await store.hydrate()
    const afterHydrate = seen.mock.calls.length
    expect(afterHydrate).toBeGreaterThan(0)
    store.update({ name: 'A' })
    expect(seen.mock.calls.length).toBe(afterHydrate + 1)
  })

  it('upgrades a version 1 record and keeps its calibration, name, language and phrases', async () => {
    const v1 = { name: 'Old', language: 'hi', calibration: CALIBRATION, usualPhrases: ['Hello'] }
    const { store, primary } = setup({ stored: v1 })
    await store.hydrate()
    await store.flush()
    expect(store.get()).toMatchObject({ name: 'Old', language: 'hi', calibration: CALIBRATION, usualPhrases: ['Hello'], version: 2 })
    expect(primary.state.data).toMatchObject({ version: 2, calibration: CALIBRATION })
  })
})

describe('the debounced writer (R24.6)', () => {
  it('saves three edits within 250 ms as one write with all three', async () => {
    const { store, primary } = setup()
    await store.hydrate()
    await store.flush()
    const before = primary.state.writes.length
    store.update({ name: 'One' })
    await vi.advanceTimersByTimeAsync(100)
    store.update({ likes: ['cricket'] })
    await vi.advanceTimersByTimeAsync(100)
    store.update({ usage: { pain: 1 } })
    await vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS - 1)
    expect(primary.state.writes.length).toBe(before)
    await vi.advanceTimersByTimeAsync(1)
    expect(primary.state.writes.length).toBe(before + 1)
    expect(primary.state.writes.at(-1)).toMatchObject({ name: 'One', likes: ['cricket'], usage: { pain: 1 } })
  })

  it('keeps both a settings edit and a calibration save made together', async () => {
    const { store, primary } = setup()
    await store.hydrate()
    store.update({ settings: { ...DEFAULT_DEVICE_SETTINGS, debug: true } })
    store.update({ calibration: CALIBRATION })
    await store.flush()
    expect(primary.state.data).toMatchObject({ calibration: CALIBRATION, settings: { debug: true } })
  })

  it('does not lose an edit made while a write is still running', async () => {
    const { store, primary } = setup()
    await store.hydrate()
    await store.flush()
    const before = primary.state.writes.length
    const slow = deferred()
    primary.state.delayWrite = slow.promise
    store.update({ settings: { ...DEFAULT_DEVICE_SETTINGS, chime: false } })
    await vi.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS)
    // The first write is now in flight. A calibration save arrives.
    store.update({ calibration: CALIBRATION })
    const flushed = store.flush()
    primary.state.delayWrite = undefined
    slow.resolve()
    await flushed
    expect(primary.state.writes.length).toBe(before + 2)
    expect(primary.state.data).toMatchObject({ calibration: CALIBRATION, settings: { chime: false } })
  })

  it('accepts a function that builds the patch from the current profile', async () => {
    const { store } = setup()
    await store.hydrate()
    store.update({ usage: { pain: 1 } })
    store.update((p) => ({ usage: { ...p.usage, pain: (p.usage['pain'] ?? 0) + 1 } }))
    expect(store.get().usage).toEqual({ pain: 2 })
  })

  it('saves at once when the page is hidden (pagehide)', async () => {
    const { store, primary } = setup({ pageListeners: true })
    await store.hydrate()
    await store.flush()
    const before = primary.state.writes.length
    store.update({ name: 'Leaving' })
    window.dispatchEvent(new Event('pagehide'))
    await vi.advanceTimersByTimeAsync(0)
    expect(primary.state.writes.length).toBe(before + 1)
    expect(primary.state.data).toMatchObject({ name: 'Leaving' })
  })

  it('saves at once when the tab becomes hidden (visibilitychange)', async () => {
    const { store, primary } = setup({ pageListeners: true })
    await store.hydrate()
    await store.flush()
    store.update({ name: 'Hidden' })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(primary.state.data).toMatchObject({ name: 'Hidden' })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  })
})

describe('storage failures (R24.7)', () => {
  it('falls back to localStorage when IndexedDB cannot be read, and still works', async () => {
    const { store, primary, fallback, warn } = setup()
    primary.state.failRead = true
    primary.state.failWrite = true
    fallback.state.data = { ...defaultProfile(), name: 'Saved in fallback', migratedFromLocalStorage: true, legacyKeysCleared: true }
    const result = await store.hydrate()
    expect(result.mode).toBe('localStorage')
    expect(store.get().name).toBe('Saved in fallback')
    store.update({ name: 'Edited' })
    await store.flush()
    expect(fallback.state.data).toMatchObject({ name: 'Edited' })
    expect(primary.state.writes).toHaveLength(0)
    expect(store.getMode()).toBe('localStorage')
    expect(warn).toHaveBeenCalled()
  })

  it('moves to localStorage when an IndexedDB write fails later', async () => {
    const { store, primary, fallback } = setup()
    await store.hydrate()
    await store.flush()
    primary.state.failWrite = true
    store.update({ name: 'Edited' })
    await store.flush()
    expect(fallback.state.data).toMatchObject({ name: 'Edited' })
    expect(store.getMode()).toBe('localStorage')
  })

  it('reads data a previous session left in the fallback when IndexedDB is empty', async () => {
    const { store, fallback } = setup()
    fallback.state.data = { ...defaultProfile(), name: 'From fallback', migratedFromLocalStorage: true, legacyKeysCleared: true }
    await store.hydrate()
    expect(store.get().name).toBe('From fallback')
  })

  it('reports memory mode and rejects flush when nothing can be saved, but keeps working', async () => {
    const { store, primary, fallback } = setup()
    primary.state.failRead = true
    primary.state.failWrite = true
    fallback.state.failRead = true
    fallback.state.failWrite = true
    const result = await store.hydrate()
    expect(result.mode).toBe('memory')
    store.update({ name: 'Only in memory' })
    await expect(store.flush()).rejects.toThrow()
    expect(store.get().name).toBe('Only in memory')
    expect(store.getMode()).toBe('memory')
  })

  it('tries again on the next change after a failed save', async () => {
    const { store, primary, fallback } = setup()
    await store.hydrate()
    await store.flush()
    primary.state.failWrite = true
    fallback.state.failWrite = true
    store.update({ name: 'First' })
    await expect(store.flush()).rejects.toThrow()
    primary.state.failWrite = false
    store.update({ likes: ['tea'] })
    await store.flush()
    expect(primary.state.data).toMatchObject({ name: 'First', likes: ['tea'] })
  })
})

describe('hydration timeout (R24.3)', () => {
  it('lets the app start after 1.5 s, keeps an edit made meanwhile, and fills in the rest later', async () => {
    const saved = { ...defaultProfile(), name: 'Stored name', likes: ['stored like'], migratedFromLocalStorage: true, legacyKeysCleared: true }
    const { store, primary } = setup({ stored: saved })
    const slow = deferred()
    primary.state.delayRead = slow.promise
    const started = vi.fn()
    void hydrateWithTimeout(store, 1500).then(started)
    await vi.advanceTimersByTimeAsync(1499)
    expect(started).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(started).toHaveBeenCalledTimes(1)
    expect(store.isHydrated()).toBe(false)
    // The app is running with defaults. The caregiver edits one field.
    store.update({ name: 'Edited meanwhile' })
    slow.resolve()
    await store.hydrate()
    expect(store.get().name).toBe('Edited meanwhile')
    expect(store.get().likes).toEqual(['stored like'])
    await store.flush()
    expect(primary.state.data).toMatchObject({ name: 'Edited meanwhile', likes: ['stored like'] })
  })

  it('resolves at once when the profile loads quickly', async () => {
    const { store } = setup()
    const started = vi.fn()
    void hydrateWithTimeout(store, 1500).then(started)
    await vi.advanceTimersByTimeAsync(0)
    expect(started).toHaveBeenCalledTimes(1)
  })
})

// ---------------------------------------------------------------------------
// Migration: never lose a person's settings (R24.4, R24.5)
// ---------------------------------------------------------------------------
describe('migration happy path', () => {
  it('writes the new profile, reads it back, and only then removes the old entries', async () => {
    const log: string[] = []
    const primary = memoryBackend('indexedDB', log)
    const fallback = memoryBackend('localStorage', log)
    const legacy = legacyStorage(allLegacy(), log)
    const store = createProfileStore({ primary: primary.backend, fallback: fallback.backend, legacyStorage: legacy, warn: vi.fn() })
    const result = await store.hydrate()

    expect(result).toEqual({ mode: 'indexedDB', migrated: true, legacyCleared: true })
    // Startup reads (primary, then the empty fallback), then write, read back, remove x3.
    const afterStart = log.indexOf('indexedDB:write')
    expect(afterStart).toBeGreaterThan(-1)
    expect(log.slice(afterStart, afterStart + 5)).toEqual([
      'indexedDB:write',
      'indexedDB:read',
      `remove:${LEGACY_SETTINGS_KEY}`,
      `remove:${LEGACY_SPEAKER_KEY}`,
      `remove:${LEGACY_USAGE_KEY}`,
    ])
    expect(Object.keys(legacy.entries)).toEqual([])
  })

  it('moves every value into the profile and saves it', async () => {
    const { store, primary } = setup({ legacy: allLegacy() })
    await store.hydrate()
    await store.flush()
    const saved = primary.state.data as SpeakerProfile
    expect(saved).toMatchObject({
      version: 2,
      name: 'Ravi',
      language: 'hi',
      people: ['Asha (daughter)', 'Dr Mehta'],
      likes: ['cricket'],
      usualPhrases: ['Put the cricket on!', 'Where is Asha?'],
      usage: LEGACY_USAGE,
      migratedFromLocalStorage: true,
      legacyKeysCleared: true,
    })
    expect(saved.settings).toMatchObject({ mode: 'longBlink', dwellMs: 1700, chime: false, debug: true })
  })

  it('verifies a snapshot that does not yet claim to be migrated', async () => {
    const { store, primary } = setup({ legacy: allLegacy() })
    await store.hydrate()
    expect(primary.state.writes[0]?.migratedFromLocalStorage).toBe(false)
    await store.flush()
    expect(primary.state.writes.at(-1)?.migratedFromLocalStorage).toBe(true)
  })

  it('keeps a version 1 calibration through the migration', async () => {
    const v1 = { name: 'Old', language: 'en', calibration: CALIBRATION, usualPhrases: [] }
    const { store, primary } = setup({ stored: v1, legacy: allLegacy() })
    await store.hydrate()
    await store.flush()
    expect(primary.state.data).toMatchObject({ calibration: CALIBRATION, name: 'Ravi' })
  })

  it('does not overwrite later edits with stale legacy entries, and does not delete them', async () => {
    const stored = { ...defaultProfile(), name: 'Edited since', migratedFromLocalStorage: true, legacyKeysCleared: false }
    const { store, legacy } = setup({ stored, legacy: allLegacy() })
    await store.hydrate()
    expect(store.get().name).toBe('Edited since')
    expect(Object.keys(legacy.entries)).toHaveLength(3)
  })

  it('records that the old entries are gone when an earlier run removed them but did not save the flag', async () => {
    const stored = { ...defaultProfile(), migratedFromLocalStorage: true, legacyKeysCleared: false }
    const { store, primary } = setup({ stored })
    await store.hydrate()
    await store.flush()
    expect(primary.state.data).toMatchObject({ legacyKeysCleared: true })
  })
})

describe('migration failure paths: the old entries are kept and a warning is logged', () => {
  it('keeps every entry when the profile cannot be written anywhere', async () => {
    const { store, primary, fallback, legacy, warn } = setup({ legacy: allLegacy() })
    primary.state.failWrite = true
    fallback.state.failWrite = true
    const result = await store.hydrate()
    expect(result.legacyCleared).toBe(false)
    expect(result.migrated).toBe(false)
    expect(Object.keys(legacy.entries).sort()).toEqual([...LEGACY_KEYS].sort())
    expect(warn).toHaveBeenCalled()
    // The person still has their settings in the running app.
    expect(store.get().settings.debug).toBe(true)
    expect(store.get().name).toBe('Ravi')
    expect(store.get().migratedFromLocalStorage).toBe(false)
  })

  it('keeps every entry when what is read back differs from what was written', async () => {
    const { store, primary, legacy, warn } = setup({ legacy: allLegacy() })
    primary.state.tamper = (written) => ({ ...written, settings: { ...DEFAULT_DEVICE_SETTINGS } })
    const result = await store.hydrate()
    expect(result.legacyCleared).toBe(false)
    expect(Object.keys(legacy.entries)).toHaveLength(3)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('did not save and read back correctly'))
  })

  it('keeps every entry when the write reports success but stores nothing', async () => {
    const { store, primary, legacy, warn } = setup({ legacy: allLegacy() })
    primary.state.dropWrites = true
    await store.hydrate()
    expect(Object.keys(legacy.entries)).toHaveLength(3)
    expect(warn).toHaveBeenCalled()
    expect(store.get().name).toBe('Ravi')
  })

  it('keeps every entry when the read back itself fails', async () => {
    const { store, primary, legacy, warn } = setup({ legacy: allLegacy() })
    primary.state.failReadAfterWrite = true
    await store.hydrate()
    expect(Object.keys(legacy.entries)).toHaveLength(3)
    expect(warn).toHaveBeenCalled()
  })

  it('migrates again at the next start, from the untouched entries, once storage works', async () => {
    // First start: the read back is wrong, so nothing is deleted.
    const first = setup({ legacy: allLegacy() })
    first.primary.state.tamper = (written) => ({ ...written, settings: { ...DEFAULT_DEVICE_SETTINGS }, name: '' })
    await first.store.hydrate()
    await first.store.flush().catch(() => undefined)
    expect(Object.keys(first.legacy.entries)).toHaveLength(3)

    // Second start: the same storage, now behaving. The record on disk is the damaged one.
    const log: string[] = []
    const primary = memoryBackend('indexedDB', log, first.primary.state.data)
    const fallback = memoryBackend('localStorage', log)
    const store = createProfileStore({ primary: primary.backend, fallback: fallback.backend, legacyStorage: first.legacy, warn: vi.fn() })
    await store.hydrate()
    await store.flush()
    expect(store.get().name).toBe('Ravi')
    expect(store.get().settings.debug).toBe(true)
    expect(store.get().settings.mode).toBe('longBlink')
    expect(Object.keys(first.legacy.entries)).toEqual([])
    expect(primary.state.data).toMatchObject({ name: 'Ravi', migratedFromLocalStorage: true, legacyKeysCleared: true })
  })

  it('migrates again at the next start when the first start could not write at all', async () => {
    const first = setup({ legacy: allLegacy() })
    first.primary.state.failWrite = true
    first.fallback.state.failWrite = true
    await first.store.hydrate()

    const store = createProfileStore({
      primary: memoryBackend('indexedDB').backend,
      fallback: memoryBackend('localStorage').backend,
      legacyStorage: first.legacy,
      warn: vi.fn(),
    })
    const result = await store.hydrate()
    expect(result).toMatchObject({ migrated: true, legacyCleared: true })
    expect(store.get().name).toBe('Ravi')
    expect(Object.keys(first.legacy.entries)).toEqual([])
  })

  it('keeps an entry that cannot be removed and does not claim to be fully cleaned', async () => {
    const { store, legacy, warn } = setup({ legacy: allLegacy() })
    legacy.failRemove.add(LEGACY_SPEAKER_KEY)
    const result = await store.hydrate()
    expect(result).toMatchObject({ migrated: true, legacyCleared: false })
    expect(Object.keys(legacy.entries)).toEqual([LEGACY_SPEAKER_KEY])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('could not remove'), expect.anything())
    expect(store.get().name).toBe('Ravi')
    expect(store.get().legacyKeysCleared).toBe(false)
  })

  it('keeps a damaged entry, migrates and removes the readable ones, and warns', async () => {
    const entries = { ...allLegacy(), [LEGACY_SPEAKER_KEY]: '{this is not json' }
    const { store, legacy, warn } = setup({ legacy: entries })
    const result = await store.hydrate()
    expect(result.legacyCleared).toBe(false)
    expect(Object.keys(legacy.entries)).toEqual([LEGACY_SPEAKER_KEY])
    expect(legacy.entries[LEGACY_SPEAKER_KEY]).toBe('{this is not json')
    expect(store.get().settings.debug).toBe(true)
    expect(store.get().usage).toEqual(LEGACY_USAGE)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(LEGACY_SPEAKER_KEY))
  })

  it('does not delete anything while the migrated profile is only in memory', async () => {
    const { store, primary, fallback, legacy } = setup({ legacy: allLegacy() })
    primary.state.failRead = true
    primary.state.failWrite = true
    fallback.state.failRead = true
    fallback.state.failWrite = true
    await store.hydrate()
    expect(store.getMode()).toBe('memory')
    expect(Object.keys(legacy.entries)).toHaveLength(3)
  })

  it('migrates into localStorage when only that works, and deletes the old entries after reading it back', async () => {
    const { store, primary, fallback, legacy } = setup({ legacy: allLegacy() })
    primary.state.failRead = true
    primary.state.failWrite = true
    const result = await store.hydrate()
    expect(result).toMatchObject({ mode: 'localStorage', migrated: true, legacyCleared: true })
    expect(fallback.state.data).toMatchObject({ name: 'Ravi' })
    expect(Object.keys(legacy.entries)).toEqual([])
  })
})

describe('stableStringify', () => {
  it('ignores key order', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(stableStringify({ a: { c: 3, d: 2 }, b: 1 }))
  })

  it('tells different values apart', () => {
    expect(stableStringify({ a: [1, 2] })).not.toBe(stableStringify({ a: [2, 1] }))
    expect(stableStringify({ a: 1 })).not.toBe(stableStringify({ a: '1' }))
  })
})
