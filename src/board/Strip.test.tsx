import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { replySourceChip } from './replySource.ts'
import { SPEAK_FAILED_TEXT, Strip, THINKING_TEXT, WAITING_TEXT } from './Strip.tsx'

const smart = replySourceChip({ cloudOn: true, online: true, lastRequestOk: true })

function strip(over: Partial<Parameters<typeof Strip>[0]> = {}) {
  return render(
    <Strip
      heard=""
      interim=""
      lang="en"
      chip={smart}
      thinking={false}
      spokenText=""
      speaking={false}
      speakFailed={false}
      micError={null}
      {...over}
    />,
  )
}

const text = (): HTMLElement => document.querySelector<HTMLElement>('[data-strip-text]') as HTMLElement

describe('what they said (R8.2, R8.3)', () => {
  it('shows the label and the last thing the partner said', () => {
    strip({ heard: 'Do you want some tea?' })
    expect(screen.getByText('They said')).toBeTruthy()
    expect(text().textContent).toBe('Do you want some tea?')
  })

  it('says it is waiting when nobody has spoken', () => {
    strip()
    expect(text().textContent).toBe(WAITING_TEXT)
    expect(WAITING_TEXT).toBe('Waiting for someone to speak.')
  })

  it('shows what is being said now in italics, ahead of the last sentence', () => {
    strip({ heard: 'Old sentence.', interim: 'Would you like' })
    expect(text().textContent).toBe('Would you like')
    expect(text().querySelector('.italic')).not.toBeNull()
  })

  it('clamps long text to two lines on screen and keeps all of it for assistive technology', () => {
    const long = 'Good morning, Ravi. '.repeat(21).slice(0, 400).trimEnd() + '!'
    strip({ heard: long })
    expect(text().className).toContain('line-clamp-2')
    expect(text().getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('status').textContent).toBe(long)
    expect(screen.getByRole('status').textContent).toHaveLength(400)
  })

  it('is a named region and marks the language', () => {
    strip({ heard: 'नमस्ते', lang: 'hi' })
    expect(screen.getByRole('region', { name: 'What they said' })).toBeTruthy()
    expect(text().getAttribute('lang')).toBe('hi')
  })

  it('uses the partner size, the eyebrow label, and no opacity text colours', () => {
    strip({ heard: 'Hello' })
    expect(text().className).toContain('t-partner')
    expect(screen.getByText('They said').className).toContain('t-eyebrow')
  })
})

describe('where the replies come from (R9.4)', () => {
  it('shows the smart replies chip', () => {
    strip()
    expect(document.querySelector('[data-chip="smart"]')?.textContent).toBe('Smart replies')
  })

  it('shows each offline chip with its reason and a warning style', () => {
    const cases = [
      { cloudOn: false, online: true, lastRequestOk: null, id: 'off', text: 'Offline replies: switch is off' },
      { cloudOn: true, online: false, lastRequestOk: null, id: 'network', text: 'Offline replies: no network' },
      { cloudOn: true, online: true, lastRequestOk: false, id: 'unavailable', text: 'Offline replies: smart replies unavailable' },
    ]
    for (const c of cases) {
      const { unmount } = strip({ chip: replySourceChip(c) })
      const chip = document.querySelector(`[data-chip="${c.id}"]`)
      expect(chip?.textContent).toBe(c.text)
      expect(chip?.className).toContain('chip-warn')
      unmount()
    }
  })

  it('shows the finding replies text while smart replies are fetched', () => {
    strip({ thinking: true })
    expect(document.querySelector('[data-chip="thinking"]')?.textContent).toBe(THINKING_TEXT)
    expect(THINKING_TEXT).toBe('Finding replies in your voice...')
    expect(document.querySelector('[data-chip="smart"]')).toBeNull()
  })
})

describe('speaking (R13.1, R13.3)', () => {
  it('shows the sentence large with the Speaking label and three bars', () => {
    strip({ heard: 'Old.', speaking: true, spokenText: 'I would like some tea.' })
    expect(screen.getByText('Speaking')).toBeTruthy()
    expect(text().textContent).toBe('I would like some tea.')
    expect(text().querySelector('.text-brass-300')).not.toBeNull()
    expect(document.querySelectorAll('[data-speaking-bars] .speaking-bar')).toHaveLength(3)
    expect(screen.queryByText('They said')).toBeNull()
  })

  it('shows no bars and the failure message when the sentence could not be spoken', () => {
    strip({ speakFailed: true, spokenText: 'Please help me sit up.' })
    expect(text().textContent).toBe('Please help me sit up.')
    expect(document.querySelector('[data-speaking-bars]')).toBeNull()
    expect(screen.getByText(SPEAK_FAILED_TEXT)).toBeTruthy()
    expect(SPEAK_FAILED_TEXT).toBe('This browser cannot speak aloud. Show this to the person with you.')
  })

  it('goes back to what they said when the speech ends', () => {
    const { rerender } = strip({ heard: 'Tea?', speaking: true, spokenText: 'Yes.' })
    rerender(
      <Strip heard="Tea?" interim="" lang="en" chip={smart} thinking={false} spokenText="" speaking={false} speakFailed={false} micError={null} />,
    )
    expect(text().textContent).toBe('Tea?')
    expect(screen.getByText('They said')).toBeTruthy()
  })
})

describe('microphone errors (R18.3)', () => {
  it('shows the reason as a warning chip', () => {
    strip({ micError: 'The microphone is not available here. Use Type.' })
    const chip = document.querySelector('[data-mic-error]')
    expect(chip?.textContent).toBe('The microphone is not available here. Use Type.')
    expect(chip?.className).toContain('chip-warn')
  })

  it('shows nothing when there is no error', () => {
    strip()
    expect(document.querySelector('[data-mic-error]')).toBeNull()
  })
})

describe('glance mode', () => {
  it('holds the caregiver tiles at the end of the strip', () => {
    strip({ glance: true, children: <button type="button">Settings</button> })
    expect(document.querySelector('[data-strip]')?.className).toContain('strip-glance')
    expect(document.querySelector('.strip-tiles')?.textContent).toBe('Settings')
  })

  it('has no tile holder in the normal strip', () => {
    strip()
    expect(document.querySelector('.strip-tiles')).toBeNull()
    expect(document.querySelector('[data-strip]')?.className).not.toContain('strip-glance')
  })
})
