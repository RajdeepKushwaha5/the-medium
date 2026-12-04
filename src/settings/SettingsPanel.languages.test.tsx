import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { profileStore } from '@/profile/profileStore.ts'
import { DEFAULT_DEVICE_SETTINGS } from '@/profile/settingsSchema.ts'

/**
 * language-packs R3.2: a pack that fails validation (here, one with an empty emergencySentence)
 * must never be offered as a language choice, even though it is installed. This needs its own
 * file so the mock of @/lang/registry.ts does not leak into SettingsPanel.test.tsx's assertions
 * about the real, valid English and Hindi packs.
 */
const fixture = vi.hoisted(() => ({
  brokenPack: {
    code: 'zz',
    displayName: 'Broken',
    direction: 'ltr' as const,
    recognitionTag: 'zz-ZZ',
    synthesisTags: ['zz-ZZ'],
    phrases: {},
    needLabels: {},
    emergencySentence: '', // invalid: R3.1
    emergencyTitle: 'BROKEN',
    emergencyInstruction: 'Broken.',
    commonWords: [],
    fontNote: null,
  },
}))

vi.mock('@/lang/registry.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lang/registry.ts')>()
  const packs: typeof real.LANGUAGE_PACKS = { ...real.LANGUAGE_PACKS, zz: fixture.brokenPack as unknown as (typeof real.LANGUAGE_PACKS)[string] }
  return {
    ...real,
    LANGUAGE_PACKS: packs,
    installedLanguageCodes: () => Object.keys(packs),
    packFor: (code: string) => packs[code] ?? real.packFor('en'),
  }
})

const voice = (name: string, lang: string) => ({ name, lang, voiceURI: `uri-${name}`, localService: true, default: false }) as SpeechSynthesisVoice
vi.mock('@/voice/speak.ts', () => ({
  isSpeechSupported: () => true,
  listVoices: () => [voice('Asha', 'en-IN')],
  speak: vi.fn(() => Promise.resolve('spoken')),
}))

beforeEach(() => {
  Object.defineProperty(window, 'speechSynthesis', { value: { addEventListener: vi.fn(), removeEventListener: vi.fn(), getVoices: () => [] }, configurable: true })
  profileStore.update({ name: '', people: [], likes: [], usualPhrases: [], settings: { ...DEFAULT_DEVICE_SETTINGS }, language: 'en' })
})

describe('an installed pack that fails validation is never offered (R3.2)', () => {
  it('shows only the valid packs (English, Hindi, Bengali), not the broken "zz" pack, even though it is installed', async () => {
    const { SettingsPanel } = await import('./SettingsPanel.tsx')
    render(<SettingsPanel open onClose={vi.fn()} onRecalibrate={null} onExit={vi.fn()} />)
    const group = screen.getByRole('radiogroup', { name: 'Language' })
    const labels = within(group).getAllByRole('radio').map((r) => r.textContent)
    expect(labels).toEqual(['EnglishSelected', 'हिन्दी', 'বাংলা'])
    expect(labels.some((l) => l.includes('Broken'))).toBe(false)
  })
})
