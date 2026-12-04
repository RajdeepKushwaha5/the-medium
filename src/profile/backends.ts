/**
 * backends.ts
 * Where the profile record is kept: IndexedDB first, one localStorage entry as a fallback.
 * These two functions are the only code in the app that touches IndexedDB or localStorage for
 * the profile, besides the legacy reader in migrate.ts.
 */
import type { SpeakerProfile } from './profile.ts'

export const DB_NAME = 'planchette'
/** Version 2 marks the version 2 profile record. The object store itself did not change. */
export const DB_VERSION = 2
export const STORE_PROFILE = 'profile'
export const PROFILE_KEY = 'speaker'
/** The one localStorage entry used when IndexedDB is not available. */
export const PROFILE_FALLBACK_KEY = 'planchette:profile:v2'

export interface ProfileBackend {
  readonly kind: 'indexedDB' | 'localStorage'
  /** The stored value as it is (not validated), or null when nothing is stored. Rejects on a storage error. */
  read(): Promise<unknown>
  /** Stores the profile. Rejects when the storage refuses. */
  write(profile: SpeakerProfile): Promise<void>
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_PROFILE)) db.createObjectStore(STORE_PROFILE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not be opened'))
    request.onblocked = () => reject(new Error('IndexedDB is blocked by another tab'))
  })
}

export function createIndexedDbBackend(factory: IDBFactory): ProfileBackend {
  return {
    kind: 'indexedDB',
    async read() {
      const db = await openDatabase(factory)
      try {
        return await new Promise<unknown>((resolve, reject) => {
          const request = db.transaction(STORE_PROFILE, 'readonly').objectStore(STORE_PROFILE).get(PROFILE_KEY)
          request.onsuccess = () => resolve(request.result ?? null)
          request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed'))
        })
      } finally {
        db.close()
      }
    },
    async write(profile) {
      const db = await openDatabase(factory)
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_PROFILE, 'readwrite')
          tx.objectStore(STORE_PROFILE).put(profile, PROFILE_KEY)
          // Resolve when the transaction has committed, not when the request was queued.
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'))
          tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write was aborted'))
        })
      } finally {
        db.close()
      }
    },
  }
}

export function createLocalStorageBackend(storage: Pick<Storage, 'getItem' | 'setItem'>): ProfileBackend {
  return {
    kind: 'localStorage',
    read() {
      try {
        const raw = storage.getItem(PROFILE_FALLBACK_KEY)
        return Promise.resolve(raw === null ? null : (JSON.parse(raw) as unknown))
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error('localStorage read failed'))
      }
    },
    write(profile) {
      try {
        storage.setItem(PROFILE_FALLBACK_KEY, JSON.stringify(profile))
        return Promise.resolve()
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error('localStorage write failed'))
      }
    },
  }
}

/** The browser's own storage, or null where the browser blocks it (private modes, sandboxes). */
export function browserLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function browserIndexedDb(): IDBFactory | null {
  try {
    return typeof indexedDB !== 'undefined' ? indexedDB : null
  } catch {
    return null
  }
}
