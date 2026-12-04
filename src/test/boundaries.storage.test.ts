import { describe, expect, it } from 'vitest'
import { findIn, sourceFiles } from './sourceFiles.ts'

/**
 * structure.md: "src/profile is the single source of truth for persisted user data."
 * Board-ui R24.8: nothing outside src/profile touches localStorage or IndexedDB, and speaker data
 * has one definition. These checks keep that true.
 */
const all = sourceFiles()
const outsideProfile = all.filter((f) => !f.path.startsWith('src/profile/'))

describe('persistence stays inside src/profile (R24.8)', () => {
  it('no file outside src/profile uses localStorage', () => {
    expect(findIn(outsideProfile, /\blocalStorage\b/)).toEqual([])
  })

  it('no file outside src/profile uses sessionStorage', () => {
    expect(findIn(outsideProfile, /\bsessionStorage\b/)).toEqual([])
  })

  it('no file outside src/profile uses indexedDB', () => {
    expect(findIn(outsideProfile, /\bindexedDB\b|\bIDBDatabase\b|\bIDBFactory\b/)).toEqual([])
  })

  it('no file outside src/profile reads a legacy storage key', () => {
    expect(findIn(outsideProfile, /planchette:(settings|speaker|usage|profile):v\d/)).toEqual([])
  })

  it('scans a real number of files, and finds the storage code where it belongs (not vacuous)', () => {
    expect(outsideProfile.length).toBeGreaterThan(30)
    expect(all.some((f) => f.path === 'src/profile/backends.ts' && /indexedDB|IDBFactory/.test(f.code))).toBe(true)
    expect(all.some((f) => f.path === 'src/profile/migrate.ts' && /planchette:settings:v1/.test(f.code))).toBe(true)
  })
})

describe('speaker data has one definition (R24.1, R24.2)', () => {
  it('SpeakerDetails and speakerStore are gone', () => {
    expect(findIn(all, /\bSpeakerDetails\b|\bspeakerStore\b|\bparseSpeaker\b/)).toEqual([])
  })

  it('SpeakerProfile is defined once, in src/profile/profile.ts', () => {
    const definitions = all.filter((f) => /export\s+interface\s+SpeakerProfile\b/.test(f.code)).map((f) => f.path)
    expect(definitions).toEqual(['src/profile/profile.ts'])
  })

  it('src/settings/store.ts only reads and writes through the profile store', () => {
    const store = all.find((f) => f.path === 'src/settings/store.ts')
    expect(store?.code).toContain("from '@/profile/profileStore.ts'")
    expect(store?.code).not.toMatch(/JSON\.(parse|stringify)/)
  })

  it('the phrase use counts are saved through the profile', () => {
    const conversation = all.find((f) => f.path === 'src/board/useConversation.ts')
    expect(conversation?.code).toContain("from '@/profile/profileStore.ts'")
    expect(conversation?.code).not.toMatch(/USAGE_KEY|setItem|getItem/)
  })

  it('lower modules take the Language type from the profile, not from settings', () => {
    const lower = all.filter((f) => /^src\/(voice|suggest)\//.test(f.path))
    expect(lower.length).toBeGreaterThan(3)
    expect(findIn(lower, /from '@\/settings\//)).toEqual([])
  })
})

describe('start up loads the profile first (R24.3)', () => {
  it('main.tsx waits for the profile, with a time limit, before it renders', () => {
    const main = all.find((f) => f.path === 'src/main.tsx')
    expect(main?.code).toContain('hydrateWithTimeout(profileStore)')
    expect(main?.code.indexOf('hydrateWithTimeout')).toBeLessThan(main?.code.indexOf('root.render') ?? -1)
  })
})
