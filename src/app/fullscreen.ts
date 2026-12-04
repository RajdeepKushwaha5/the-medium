import { useSyncExternalStore } from 'react'

/**
 * Full screen helpers (board-ui R4.5). Full screen is always best effort: a browser may refuse it
 * (no user gesture, iPad Safari, an embedding page). A refusal changes nothing and never throws.
 */
export function isFullscreenSupported(): boolean {
  return typeof document !== 'undefined' && document.fullscreenEnabled === true
}

export function isFullscreen(): boolean {
  return typeof document !== 'undefined' && document.fullscreenElement !== null && document.fullscreenElement !== undefined
}

/** Asks for full screen. Resolves true when the page is full screen afterwards. */
export async function requestFullscreen(): Promise<boolean> {
  try {
    if (!isFullscreenSupported()) return false
    if (isFullscreen()) return true
    await document.documentElement.requestFullscreen()
    return true
  } catch {
    return false
  }
}

/** Leaves full screen when in it, enters it otherwise. Resolves true when the page is full screen afterwards. */
export async function toggleFullscreen(): Promise<boolean> {
  try {
    if (isFullscreen()) {
      await document.exitFullscreen()
      return false
    }
    return await requestFullscreen()
  } catch {
    return isFullscreen()
  }
}

function subscribe(onChange: () => void): () => void {
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}

export interface FullscreenState {
  supported: boolean
  active: boolean
  toggle: () => Promise<boolean>
}

export function useFullscreen(): FullscreenState {
  const active = useSyncExternalStore(subscribe, isFullscreen, () => false)
  return { supported: isFullscreenSupported(), active, toggle: toggleFullscreen }
}
