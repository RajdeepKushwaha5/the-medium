/**
 * profileStore.ts
 * The one in memory copy of everything The Medium saves, with a single debounced writer.
 *
 * Reads are synchronous (components render from memory). Writes go to IndexedDB, or to one
 * localStorage entry when IndexedDB fails, through one writer, so a calibration save, a settings
 * change and a usage count can never overwrite each other.
 *
 * Migration safety (board-ui R24): the old localStorage entries are deleted only after the new
 * profile has been written AND read back identical. If anything fails, the old entries stay and a
 * warning is logged, so a person never loses their settings.
 */
import {
  browserIndexedDb,
  browserLocalStorage,
  createIndexedDbBackend,
  createLocalStorageBackend,
  type ProfileBackend,
} from './backends.ts'
import { migrate, readLegacy } from './migrate.ts'
import { defaultProfile, parseProfile } from './settingsSchema.ts'
import type { SpeakerProfile } from './profile.ts'

/** Edits within this long of each other are saved together (R24.6). */
export const SAVE_DEBOUNCE_MS = 250
/** How long the app waits for the profile before it starts with defaults (R24.3). */
export const HYDRATE_TIMEOUT_MS = 1500

export type StorageMode = 'indexedDB' | 'localStorage' | 'memory'
export type ProfilePatch = Partial<Omit<SpeakerProfile, 'version'>>

export interface HydrateResult {
  /** Where the profile is saved now. 'memory' means nowhere: it will be lost when the tab closes. */
  mode: StorageMode
  /** True when this start moved legacy localStorage values into the profile. */
  migrated: boolean
  /** True when the old localStorage entries were deleted at this start. */
  legacyCleared: boolean
}

export interface ProfileStoreDeps {
  primary: ProfileBackend | null
  fallback: ProfileBackend | null
  legacyStorage: Pick<Storage, 'getItem' | 'removeItem'> | null
  /** Listen for page hide to save at once. Off in tests that do not need it. */
  pageListeners?: boolean
  warn?: (message: string, detail?: unknown) => void
}

export interface ProfileStore {
  get(): SpeakerProfile
  subscribe(fn: () => void): () => void
  /** Changes some fields. Saved after SAVE_DEBOUNCE_MS, or at once on flush(). */
  update(patch: ProfilePatch | ((current: SpeakerProfile) => ProfilePatch)): void
  /** Loads the saved profile, migrating legacy entries once. Safe to call many times. */
  hydrate(): Promise<HydrateResult>
  isHydrated(): boolean
  /** Writes pending changes now. Rejects when nothing could be saved. */
  flush(): Promise<void>
  getMode(): StorageMode
}

/** JSON with sorted keys, so two equal profiles compare equal whatever the key order. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

function defaultWarn(message: string, detail?: unknown): void {
  console.warn(`[planchette] ${message}`, detail ?? '')
}

export function createProfileStore(deps: ProfileStoreDeps): ProfileStore {
  const warn = deps.warn ?? defaultWarn
  let profile = defaultProfile()
  let mode: StorageMode = deps.primary ? 'indexedDB' : deps.fallback ? 'localStorage' : 'memory'
  let hydrated = false
  let hydrating: Promise<HydrateResult> | null = null
  /** Fields changed by the app, so a late load never overwrites them. */
  const edited = new Set<keyof SpeakerProfile>()
  const listeners = new Set<() => void>()

  let dirty = false
  let timer: ReturnType<typeof setTimeout> | null = null
  let inFlight: Promise<void> | null = null
  let lastError: unknown = null

  const notify = (): void => {
    for (const fn of [...listeners]) fn()
  }

  function setMode(next: StorageMode): void {
    if (mode === next) return
    mode = next
    notify()
  }

  /** The backend to try first, then the other one. */
  function order(): ProfileBackend[] {
    const all = [deps.primary, deps.fallback].filter((b): b is ProfileBackend => b !== null)
    const current = all.find((b) => b.kind === mode)
    return current ? [current, ...all.filter((b) => b !== current)] : all
  }

  async function writeSnapshot(snapshot: SpeakerProfile): Promise<void> {
    for (const backend of order()) {
      try {
        await backend.write(snapshot)
        setMode(backend.kind)
        return
      } catch (error) {
        warn(`could not save the profile to ${backend.kind}`, error)
      }
    }
    setMode('memory')
    throw new Error('The profile could not be saved anywhere.')
  }

  async function readCurrent(): Promise<unknown> {
    let failure: unknown = null
    for (const backend of order()) {
      try {
        return await backend.read()
      } catch (error) {
        failure = error
      }
    }
    throw failure instanceof Error ? failure : new Error('The profile could not be read.')
  }

  function writePending(): Promise<void> {
    if (inFlight) return inFlight
    inFlight = (async () => {
      try {
        while (dirty) {
          dirty = false
          try {
            await writeSnapshot(profile)
            lastError = null
          } catch (error) {
            dirty = true
            lastError = error
            return
          }
        }
      } finally {
        inFlight = null
      }
    })()
    return inFlight
  }

  function scheduleWrite(): void {
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      void writePending()
    }, SAVE_DEBOUNCE_MS)
  }

  async function flush(): Promise<void> {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    while (dirty || inFlight) {
      await writePending()
      if (lastError) throw lastError instanceof Error ? lastError : new Error('The profile could not be saved.')
    }
  }

  function update(arg: ProfilePatch | ((current: SpeakerProfile) => ProfilePatch)): void {
    const patch = typeof arg === 'function' ? arg(profile) : arg
    const keys = Object.keys(patch) as (keyof SpeakerProfile)[]
    if (keys.length === 0) return
    profile = { ...profile, ...patch, version: 2 }
    for (const key of keys) edited.add(key)
    dirty = true
    notify()
    scheduleWrite()
  }

  /** Writes a snapshot and reads it back. True only when what was read equals what was written. */
  async function persistAndVerify(snapshot: SpeakerProfile): Promise<boolean> {
    try {
      await writeSnapshot(snapshot)
      const back = await readCurrent()
      if (back === null || back === undefined) return false
      return stableStringify(parseProfile(back)) === stableStringify(parseProfile(snapshot))
    } catch (error) {
      warn('the migrated profile could not be verified', error)
      return false
    }
  }

  async function readStored(): Promise<unknown> {
    let stored: unknown = null
    let primaryRead = false
    if (deps.primary) {
      try {
        stored = await deps.primary.read()
        primaryRead = true
        setMode('indexedDB')
      } catch (error) {
        warn('could not read the profile from IndexedDB', error)
      }
    }
    if ((stored === null || stored === undefined) && deps.fallback) {
      try {
        const fromFallback = await deps.fallback.read()
        if (fromFallback !== null && fromFallback !== undefined) stored = fromFallback
        if (!primaryRead) setMode('localStorage')
      } catch (error) {
        warn('could not read the profile from localStorage', error)
        if (!primaryRead) setMode('memory')
      }
    }
    return stored ?? null
  }

  async function runHydrate(): Promise<HydrateResult> {
    const stored = await readStored()
    const legacy = readLegacy(deps.legacyStorage)
    const alreadyMigrated = parseProfile(stored).migratedFromLocalStorage
    // Legacy data that still has to be moved, and has not been confirmed as saved.
    const pending = !alreadyMigrated && legacy.readable.length > 0
    const loaded = migrate(stored, legacy.values)
    // Until the new profile is read back correctly, the profile does not claim to be migrated.
    // If saving goes wrong, the next start migrates again from the untouched legacy entries.
    if (pending) loaded.migratedFromLocalStorage = false

    // Anything the app changed while the load was running wins over the loaded value.
    const merged: SpeakerProfile = { ...loaded }
    for (const key of edited) (merged as unknown as Record<string, unknown>)[key] = profile[key]
    profile = merged
    hydrated = true
    notify()
    if (edited.size > 0) {
      dirty = true
      scheduleWrite()
    }

    for (const key of legacy.unreadable) warn(`the old setting ${key} could not be read, so it was kept`)

    let legacyCleared = false
    let migrated = false
    if (pending) {
      // Write the new profile, read it back, and only then let go of the old entries.
      if (await persistAndVerify(profile)) {
        let removed = 0
        for (const key of legacy.readable) {
          try {
            deps.legacyStorage?.removeItem(key)
            removed += 1
          } catch (error) {
            warn(`could not remove the old entry ${key}, so it was kept`, error)
          }
        }
        migrated = true
        legacyCleared = removed === legacy.readable.length && legacy.unreadable.length === 0
        update({ migratedFromLocalStorage: true, legacyKeysCleared: legacyCleared })
      } else {
        warn('the migrated profile did not save and read back correctly, so the old settings were kept')
      }
    } else if (!alreadyMigrated) {
      // Nothing readable to move: a new install, or only damaged entries (which are kept).
      legacyCleared = legacy.unreadable.length === 0
      update({ migratedFromLocalStorage: true, legacyKeysCleared: legacyCleared })
    } else if (!profile.legacyKeysCleared && legacy.readable.length === 0 && legacy.unreadable.length === 0) {
      // Migrated earlier and the old entries are gone: record that.
      legacyCleared = true
      update({ legacyKeysCleared: true })
    }

    return { mode, migrated, legacyCleared }
  }
  function hydrate(): Promise<HydrateResult> {
    hydrating ??= runHydrate().catch((error: unknown) => {
      // Never block the app on storage. Start with what is in memory.
      warn('the profile could not be loaded, starting with defaults', error)
      hydrated = true
      notify()
      return { mode, migrated: false, legacyCleared: false }
    })
    return hydrating
  }

  if (deps.pageListeners && typeof window !== 'undefined') {
    const save = (): void => {
      void flush().catch(() => undefined)
    }
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') save()
    })
  }

  return {
    get: () => profile,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    update,
    hydrate,
    isHydrated: () => hydrated,
    flush,
    getMode: () => mode,
  }
}

/** The app's store, on the browser's storage. */
export function createBrowserProfileStore(): ProfileStore {
  const idb = browserIndexedDb()
  const local = browserLocalStorage()
  return createProfileStore({
    primary: idb ? createIndexedDbBackend(idb) : null,
    fallback: local ? createLocalStorageBackend(local) : null,
    legacyStorage: local,
    pageListeners: true,
  })
}

export const profileStore: ProfileStore = createBrowserProfileStore()

/** Used by tests and by `main.tsx`: wait for the profile, but never longer than the timeout. */
export function hydrateWithTimeout(store: ProfileStore, timeoutMs: number = HYDRATE_TIMEOUT_MS): Promise<void> {
  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, timeoutMs)
    void store.hydrate().then(
      () => {
        clearTimeout(timeout)
        resolve()
      },
      () => {
        clearTimeout(timeout)
        resolve()
      },
    )
  })
}
