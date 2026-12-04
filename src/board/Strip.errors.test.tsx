/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetFakeEngine } from '@/test/fakeEngine.ts'
import { NO_MIC_TEXT } from './Board.tsx'
import { CaregiverTiles, MIC_TEXT } from './Rail.tsx'
import { replySourceChip } from './replySource.ts'
import { Strip } from './Strip.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

const css = readFileSync(resolve(process.cwd(), 'src/app/theme.css'), 'utf8')
const RECOGNITION_ERROR = 'Microphone access was blocked, so Planchette cannot hear the conversation.'

function stripWith(micError: string | null): void {
  render(
    <Strip
      heard=""
      interim=""
      lang="en"
      chip={replySourceChip({ cloudOn: true, online: true, lastRequestOk: true })}
      thinking={false}
      spokenText=""
      speaking={false}
      speakFailed={false}
      micError={micError}
    />,
  )
}

function caregiverTiles(): void {
  render(
    <CaregiverTiles
      mic="unsupported"
      micLive={false}
      cloudOn
      fullscreen={{ supported: true, active: false }}
      onToggleMic={() => {}}
      onType={() => {}}
      onToggleCloud={() => {}}
      onToggleFullscreen={() => {}}
      onSettings={() => {}}
    />,
  )
}

beforeEach(() => {
  resetFakeEngine()
})

describe('speech recognition errors in the strip (R18.3)', () => {
  it.each([
    ['not supported', NO_MIC_TEXT],
    ['failed', RECOGNITION_ERROR],
  ])('shows the reason when recognition is %s', (_case, message) => {
    stripWith(message)
    const chip = document.querySelector<HTMLElement>('[data-mic-error]')
    expect(chip?.textContent).toBe(message)
  })

  it('writes the reason in ember text with a microphone icon', () => {
    stripWith(RECOGNITION_ERROR)
    const chip = document.querySelector<HTMLElement>('[data-mic-error]') as HTMLElement
    expect(chip.querySelector('.text-ember')?.textContent).toBe(RECOGNITION_ERROR)
    expect(chip.querySelector('[data-icon="mic-off"]')).not.toBeNull()
  })

  it('sits on wood-950, so the ember text has its contrast', () => {
    stripWith(RECOGNITION_ERROR)
    const chip = document.querySelector<HTMLElement>('[data-mic-error]') as HTMLElement
    expect(chip.className.split(/\s+/)).toContain('chip')
    const at = css.indexOf('.chip {')
    expect(css.slice(at, css.indexOf('}', at))).toContain('background: var(--color-wood-950)')
  })

  it('shows no reason when recognition works', () => {
    stripWith(null)
    expect(document.querySelector('[data-mic-error]')).toBeNull()
  })
})

describe('Type stays available when the microphone does not work (R18.3)', () => {
  it('keeps the Type tile, enabled, while the Mic tile is off', () => {
    caregiverTiles()
    const type = screen.getByRole('button', { name: 'Type' })
    expect(type.getAttribute('aria-disabled')).not.toBe('true')
    expect(type.hasAttribute('disabled')).toBe(false)
    expect(screen.getByRole('button', { name: MIC_TEXT.unsupported.label }).getAttribute('aria-disabled')).toBe('true')
  })
})
