import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DRAFT_COMMIT_MS, useListDraft } from './useListDraft.ts'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

/** A field wired like the settings panel: the saved list comes back in as a prop. */
function Field({ initial, separator, commit }: { initial: string[]; separator: string; commit: (next: string[]) => void }) {
  const [list, setList] = useState(initial)
  const draft = useListDraft(list, separator, (next) => {
    commit(next)
    setList(next)
  })
  return <textarea aria-label="field" value={draft.text} onChange={(e) => draft.onChange(e.target.value)} onBlur={draft.onBlur} />
}

function field(): HTMLTextAreaElement {
  return screen.getByLabelText('field') as HTMLTextAreaElement
}

function type(value: string): void {
  fireEvent.change(field(), { target: { value } })
}

describe('useListDraft (R24, design.md section 10.3)', () => {
  it('starts with the list joined by the separator', () => {
    render(<Field initial={['Asha (daughter)', 'Dr Mehta']} separator=", " commit={vi.fn()} />)
    expect(field().value).toBe('Asha (daughter), Dr Mehta')
  })

  it('keeps a trailing comma while typing and saves the parsed list 300 ms after typing stops', () => {
    const commit = vi.fn()
    render(<Field initial={[]} separator=", " commit={commit} />)
    type('Asha (daughter),')
    expect(field().value).toBe('Asha (daughter),')
    expect(commit).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(DRAFT_COMMIT_MS - 1)
    })
    expect(commit).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith(['Asha (daughter)'])
    // The saved list came back as a prop, and the field still shows what was typed.
    expect(field().value).toBe('Asha (daughter),')
  })

  it('lets the person carry on typing after the pause', () => {
    const commit = vi.fn()
    render(<Field initial={[]} separator=", " commit={commit} />)
    type('Asha,')
    act(() => {
      vi.advanceTimersByTime(DRAFT_COMMIT_MS)
    })
    type('Asha, Ravi')
    act(() => {
      vi.advanceTimersByTime(DRAFT_COMMIT_MS)
    })
    expect(commit).toHaveBeenLastCalledWith(['Asha', 'Ravi'])
    expect(field().value).toBe('Asha, Ravi')
  })

  it('keeps a new line while typing phrases', () => {
    const commit = vi.fn()
    render(<Field initial={[]} separator={'\n'} commit={commit} />)
    type('Put the cricket on!\n')
    expect(field().value).toBe('Put the cricket on!\n')
    act(() => {
      vi.advanceTimersByTime(DRAFT_COMMIT_MS)
    })
    expect(commit).toHaveBeenCalledWith(['Put the cricket on!'])
    expect(field().value).toBe('Put the cricket on!\n')
  })

  it('saves one list for a burst of typing', () => {
    const commit = vi.fn()
    render(<Field initial={[]} separator=", " commit={commit} />)
    for (const text of ['a', 'ab', 'abc', 'abc,', 'abc, d']) {
      type(text)
      act(() => {
        vi.advanceTimersByTime(100)
      })
    }
    expect(commit).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(DRAFT_COMMIT_MS)
    })
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith(['abc', 'd'])
  })

  it('saves at once on blur and tidies the text', () => {
    const commit = vi.fn()
    render(<Field initial={[]} separator=", " commit={commit} />)
    type('Asha (daughter),')
    fireEvent.blur(field())
    expect(commit).toHaveBeenCalledWith(['Asha (daughter)'])
    expect(field().value).toBe('Asha (daughter)')
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(commit).toHaveBeenCalledTimes(1)
  })

  it('saves a change that is still waiting when the field goes away', () => {
    const commit = vi.fn()
    const { unmount } = render(<Field initial={[]} separator=", " commit={commit} />)
    type('Asha, Ravi')
    unmount()
    expect(commit).toHaveBeenCalledWith(['Asha', 'Ravi'])
  })

  it('does not save a list that did not change', () => {
    const commit = vi.fn()
    render(<Field initial={['Asha']} separator=", " commit={commit} />)
    type('Asha,')
    act(() => {
      vi.advanceTimersByTime(DRAFT_COMMIT_MS)
    })
    expect(commit).not.toHaveBeenCalled()
  })

  it('saves an empty list when the field is cleared', () => {
    const commit = vi.fn()
    render(<Field initial={['Asha']} separator=", " commit={commit} />)
    type('')
    act(() => {
      vi.advanceTimersByTime(DRAFT_COMMIT_MS)
    })
    expect(commit).toHaveBeenCalledWith([])
  })

  it('shows a change that arrives from elsewhere when nothing is being typed', () => {
    function Outer(): React.JSX.Element {
      const [list, setList] = useState<string[]>(['Asha'])
      const draft = useListDraft(list, ', ', setList)
      return (
        <>
          <input aria-label="draft" value={draft.text} onChange={(e) => draft.onChange(e.target.value)} onBlur={draft.onBlur} />
          <button type="button" onClick={() => setList(['Migrated', 'Values'])}>external</button>
        </>
      )
    }
    render(<Outer />)
    fireEvent.click(screen.getByRole('button', { name: 'external' }))
    expect((screen.getByLabelText('draft') as HTMLInputElement).value).toBe('Migrated, Values')
  })

  it('does not replace what is being typed when a change arrives from elsewhere', () => {
    function Outer(): React.JSX.Element {
      const [list, setList] = useState<string[]>(['Asha'])
      const draft = useListDraft(list, ', ', () => undefined)
      return (
        <>
          <input aria-label="draft" value={draft.text} onChange={(e) => draft.onChange(e.target.value)} onBlur={draft.onBlur} />
          <button type="button" onClick={() => setList(['Other'])}>external</button>
        </>
      )
    }
    render(<Outer />)
    fireEvent.change(screen.getByLabelText('draft'), { target: { value: 'Typing now' } })
    fireEvent.click(screen.getByRole('button', { name: 'external' }))
    expect((screen.getByLabelText('draft') as HTMLInputElement).value).toBe('Typing now')
  })
})
