import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createIndexedDbBackend, createLocalStorageBackend, DB_NAME, PROFILE_FALLBACK_KEY } from './backends.ts'
import { LEGACY_SETTINGS_KEY, LEGACY_SPEAKER_KEY, LEGACY_USAGE_KEY } from './migrate.ts'
import { createProfileStore } from './profileStore.ts'
import { defaultProfile } from './settingsSchema.ts'

/** The real IndexedDB code, run on fake-indexeddb. */
const CALIBRATION = {
  pointer: { yawLeft: -10, yawRight: 10, pitchTop: -8, pitchBottom: 8 },
  neutralYaw: 0,
  neutralPitch: 0,
  naturalBlinkDurationMs: 200,
  longBlinkThresholdMs: 400,
  openEyeBaseline: 0,
  blinkClosedThreshold: 0.5,
}

/** Creates the database the way the old app did: version 1, a `profile` store, a v1 record. */
function seedVersion1(record: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('profile')
    }
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('profile', 'readwrite')
      tx.objectStore('profile').put(record, 'speaker')
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => reject(tx.error)
    }
    request.onerror = () => reject(request.error)
  })
}

function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

function legacyEntries(): Record<string, string> {
  return {
    [LEGACY_SETTINGS_KEY]: JSON.stringify({ mode: 'glance', language: 'hi', debug: true }),
    [LEGACY_SPEAKER_KEY]: JSON.stringify({ name: 'Ravi', people: 'Asha', likes: 'cricket', phrases: 'Hello' }),
    [LEGACY_USAGE_KEY]: JSON.stringify({ water: 2 }),
  }
}

function legacyOver(entries: Record<string, string>) {
  return {
    getItem: (key: string): string | null => entries[key] ?? null,
    removeItem: (key: string): void => {
      delete entries[key]
    },
  }
}

beforeEach(async () => {
  await deleteDatabase()
})

describe('IndexedDB backend (R24.1)', () => {
  it('returns null before anything is saved', async () => {
    await expect(createIndexedDbBackend(indexedDB).read()).resolves.toBeNull()
  })

  it('saves and reads back a profile', async () => {
    const backend = createIndexedDbBackend(indexedDB)
    const profile = { ...defaultProfile(), name: 'Ravi', calibration: CALIBRATION }
    await backend.write(profile)
    await expect(backend.read()).resolves.toEqual(profile)
  })

  it('opens the database at version 2', async () => {
    await createIndexedDbBackend(indexedDB).write(defaultProfile())
    const databases = await indexedDB.databases()
    expect(databases.find((d) => d.name === DB_NAME)?.version).toBe(2)
  })

  it('upgrades a version 1 database and still reads its record', async () => {
    const v1 = { name: 'Old', language: 'hi', calibration: CALIBRATION, usualPhrases: ['Hello'] }
    await seedVersion1(v1)
    const backend = createIndexedDbBackend(indexedDB)
    await expect(backend.read()).resolves.toEqual(v1)
    const databases = await indexedDB.databases()
    expect(databases.find((d) => d.name === DB_NAME)?.version).toBe(2)
  })

  it('does not leave connections open that would block a later upgrade', async () => {
    const backend = createIndexedDbBackend(indexedDB)
    await backend.write(defaultProfile())
    await backend.read()
    await expect(deleteDatabase()).resolves.toBeUndefined()
  })
})

describe('localStorage backend (R24.7)', () => {
  it('uses the one key owned by src/profile', async () => {
    const store = new Map<string, string>()
    const backend = createLocalStorageBackend({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
    })
    await backend.write({ ...defaultProfile(), name: 'Ravi' })
    expect([...store.keys()]).toEqual([PROFILE_FALLBACK_KEY])
    expect(PROFILE_FALLBACK_KEY).toBe('planchette:profile:v2')
    await expect(backend.read()).resolves.toMatchObject({ name: 'Ravi' })
  })

  it('rejects when the browser refuses to store', async () => {
    const backend = createLocalStorageBackend({
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    })
    await expect(backend.write(defaultProfile())).rejects.toThrow('QuotaExceededError')
  })

  it('rejects when the stored text is not JSON', async () => {
    const backend = createLocalStorageBackend({ getItem: () => '{oops', setItem: () => undefined })
    await expect(backend.read()).rejects.toThrow()
  })
})

describe('the store on IndexedDB', () => {
  it('upgrades a version 1 profile and keeps its calibration (R24.4)', async () => {
    await seedVersion1({ name: 'Old', language: 'hi', calibration: CALIBRATION, usualPhrases: ['Hello'] })
    const store = createProfileStore({ primary: createIndexedDbBackend(indexedDB), fallback: null, legacyStorage: legacyOver({}), warn: vi.fn() })
    await store.hydrate()
    await store.flush()
    expect(store.get()).toMatchObject({ version: 2, name: 'Old', language: 'hi', calibration: CALIBRATION, usualPhrases: ['Hello'] })
    await expect(createIndexedDbBackend(indexedDB).read()).resolves.toMatchObject({ version: 2, calibration: CALIBRATION })
  })

  it('migrates the legacy localStorage keys, then removes them, and the data survives a reload', async () => {
    const entries = legacyEntries()
    const first = createProfileStore({ primary: createIndexedDbBackend(indexedDB), fallback: null, legacyStorage: legacyOver(entries), warn: vi.fn() })
    const result = await first.hydrate()
    await first.flush()
    expect(result).toMatchObject({ mode: 'indexedDB', migrated: true, legacyCleared: true })
    expect(Object.keys(entries)).toEqual([])

    // A new store, as after reloading the page.
    const second = createProfileStore({ primary: createIndexedDbBackend(indexedDB), fallback: null, legacyStorage: legacyOver(entries), warn: vi.fn() })
    await second.hydrate()
    expect(second.get()).toMatchObject({
      name: 'Ravi',
      language: 'hi',
      people: ['Asha'],
      likes: ['cricket'],
      usualPhrases: ['Hello'],
      usage: { water: 2 },
      migratedFromLocalStorage: true,
      legacyKeysCleared: true,
    })
    expect(second.get().settings).toMatchObject({ mode: 'glance', debug: true })
  })

  it('keeps the legacy keys when IndexedDB refuses to write', async () => {
    const entries = legacyEntries()
    const failing = createIndexedDbBackend({
      ...indexedDB,
      open: () => {
        throw new Error('IndexedDB is not available')
      },
    } as unknown as IDBFactory)
    const warn = vi.fn()
    const store = createProfileStore({ primary: failing, fallback: null, legacyStorage: legacyOver(entries), warn })
    const result = await store.hydrate()
    expect(result.legacyCleared).toBe(false)
    expect(Object.keys(entries)).toHaveLength(3)
    expect(warn).toHaveBeenCalled()
    expect(store.get().name).toBe('Ravi')
  })
})
