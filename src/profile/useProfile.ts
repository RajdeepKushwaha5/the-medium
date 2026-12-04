import { useSyncExternalStore } from 'react'
import type { SpeakerProfile } from './profile.ts'
import { profileStore, type StorageMode } from './profileStore.ts'

/**
 * Reads part of the profile. `select` must return a value that stays the same object while the
 * data is unchanged (a field of the profile, not a freshly built object), or React will loop.
 */
export function useProfile<T>(select: (profile: SpeakerProfile) => T): T {
  const read = (): T => select(profileStore.get())
  return useSyncExternalStore(profileStore.subscribe, read, read)
}

/** Where the profile is being saved. 'memory' means nowhere (R16.8). */
export function useProfileStorageMode(): StorageMode {
  return useSyncExternalStore(profileStore.subscribe, profileStore.getMode, profileStore.getMode)
}
