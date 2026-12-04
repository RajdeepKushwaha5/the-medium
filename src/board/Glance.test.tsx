import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Suggestion } from '@/suggest/ranking.ts'
import { resetFakeEngine } from '@/test/fakeEngine.ts'
import { Glance } from './Glance.tsx'
import { Strip } from './Strip.tsx'
import { CaregiverTiles } from './Rail.tsx'
import { replySourceChip } from './replySource.ts'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

const four: Suggestion[] = [
  { id: 'a', text: 'Yes.', source: 'bank' },
  { id: 'b', text: 'No.', source: 'bank' },
  { id: 'c', text: 'Maybe.', source: 'bank' },
  { id: 'd', text: 'Later.', source: 'bank' },
]

function glance(over: Partial<Parameters<typeof Glance>[0]> = {}) {
  const onChoose = vi.fn()
  const onHelp = vi.fn()
  const view = render(<Glance suggestions={four} language="en" resetKey="" onChoose={onChoose} onHelp={onHelp} {...over} />)
  return { ...view, onChoose, onHelp }
}

beforeEach(() => resetFakeEngine())

describe('Glance (R12.1)', () => {
  it('shows four large targets registered for the head pointer', () => {
    glance()
    const ids = [...document.querySelectorAll('[data-tile-id]')].map((t) => t.getAttribute('data-tile-id'))
    expect(ids).toEqual(['glance-tl', 'glance-tr', 'glance-bl', 'glance-br'])
  })

  it('shows three choices and a More target', () => {
    glance()
    expect(screen.getByText('Yes.')).toBeTruthy()
    expect(screen.getByText('No.')).toBeTruthy()
    expect(screen.getByText('Maybe.')).toBeTruthy()
    expect(screen.getByText('More')).toBeTruthy()
    expect(screen.queryByText('Later.')).toBeNull()
  })

  it('pages through the replies, the quick needs and Call for help with More', () => {
    glance()
    const more = (): void => {
      fireEvent.click(document.querySelector('[data-tile-id="glance-br"]') as HTMLElement)
    }
    expect(screen.getByText('page 1 of 5')).toBeTruthy()
    more()
    expect(screen.getByText('Later.')).toBeTruthy()
    expect(screen.getByText('page 2 of 5')).toBeTruthy()
    for (let i = 0; i < 3; i += 1) more()
    expect(screen.getByText('Call for help')).toBeTruthy()
  })

  it('wraps back to the first page', () => {
    glance()
    for (let i = 0; i < 5; i += 1) fireEvent.click(document.querySelector('[data-tile-id="glance-br"]') as HTMLElement)
    expect(screen.getByText('page 1 of 5')).toBeTruthy()
    expect(screen.getByText('Yes.')).toBeTruthy()
  })

  it('returns to the first page for a new question', () => {
    const { rerender, onChoose, onHelp } = glance()
    fireEvent.click(document.querySelector('[data-tile-id="glance-br"]') as HTMLElement)
    expect(screen.getByText('page 2 of 5')).toBeTruthy()
    rerender(<Glance suggestions={four} language="en" resetKey="Are you in pain?" onChoose={onChoose} onHelp={onHelp} />)
    expect(screen.getByText('page 1 of 5')).toBeTruthy()
  })

  it('chooses the sentence and id of a target', () => {
    const { onChoose } = glance()
    fireEvent.click(document.querySelector('[data-tile-id="glance-tr"]') as HTMLElement)
    expect(onChoose).toHaveBeenCalledWith('No.', 'b')
  })

  it('reaches Call for help, as a danger tile', () => {
    const { onHelp } = glance()
    for (let i = 0; i < 4; i += 1) fireEvent.click(document.querySelector('[data-tile-id="glance-br"]') as HTMLElement)
    const help = screen.getByText('Call for help').closest('button') as HTMLElement
    expect(help.classList.contains('danger')).toBe(true)
    fireEvent.click(help)
    expect(onHelp).toHaveBeenCalledTimes(1)
  })

  it('has the resting area, drawn to match the gesture, and a label', () => {
    glance()
    const rest = document.querySelector('[data-glance-rest]')
    expect(rest?.className).toContain('glance-rest')
    expect(rest?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByText('rest here')).toBeTruthy()
  })

  it('has no rail and no history', () => {
    glance()
    expect(document.querySelector('[data-tile-id^="nav-"]')).toBeNull()
    expect(document.querySelector('[data-history]')).toBeNull()
  })

  it('marks the language of each target, for Hindi', () => {
    glance({ language: 'hi' })
    expect(document.querySelector('[data-tile-id="glance-tl"]')?.getAttribute('lang')).toBe('hi')
  })
})

describe('the caregiver tiles in the strip (R12.2)', () => {
  function stripWithTiles() {
    return render(
      <Strip
        heard=""
        interim=""
        lang="en"
        chip={replySourceChip({ cloudOn: true, online: true, lastRequestOk: null })}
        thinking={false}
        spokenText=""
        speaking={false}
        speakFailed={false}
        micError={null}
        glance
      >
        <CaregiverTiles
          mic="listening"
          micLive
          cloudOn
          fullscreen={{ supported: true, active: false }}
          pointerOnly
          onToggleMic={vi.fn()}
          onType={vi.fn()}
          onToggleCloud={vi.fn()}
          onToggleFullscreen={vi.fn()}
          onSettings={vi.fn()}
        />
      </Strip>,
    )
  }

  it('has the five tiles, still operable by mouse, keyboard and touch', () => {
    stripWithTiles()
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(5)
    for (const b of buttons) expect(b.className).toContain('min-h-[120px]')
  })

  it('has no data-tile-id on any of them, so the glance gesture cannot choose them', () => {
    stripWithTiles()
    expect(document.querySelectorAll('[data-tile-id]')).toHaveLength(0)
    expect(document.querySelectorAll('[data-tile-key^="ctl-"]')).toHaveLength(5)
  })

  it('still works by click', () => {
    const onSettings = vi.fn()
    render(
      <CaregiverTiles
        mic="off"
        micLive={false}
        cloudOn={false}
        fullscreen={{ supported: false, active: false }}
        pointerOnly
        onToggleMic={vi.fn()}
        onType={vi.fn()}
        onToggleCloud={vi.fn()}
        onToggleFullscreen={vi.fn()}
        onSettings={onSettings}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(onSettings).toHaveBeenCalledTimes(1)
  })
})
