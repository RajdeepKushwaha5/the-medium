import { useCallback, useEffect, useRef, useState } from 'react'
import { listOf, parseStringList } from '@/profile/settingsSchema.ts'

/** How long typing must pause before the list is saved (R24, design.md section 10.3). */
export const DRAFT_COMMIT_MS = 300

export interface ListDraft {
  /** What the text field shows. Keeps a trailing comma or a new line while somebody is typing. */
  text: string
  onChange: (value: string) => void
  onBlur: () => void
}

/**
 * A text field for a list saved in the profile (people, likes, usual phrases).
 *
 * The field keeps its own text while the caregiver types, so a trailing comma or a new line is
 * never eaten by the parsing. The parsed list is saved 300 ms after typing stops, on blur, and
 * when the field goes away. A change that comes from somewhere else (a migration, another tab)
 * replaces the text only when nothing is being typed.
 */
export function useListDraft(list: string[], separator: string, commit: (next: string[]) => void): ListDraft {
  const [text, setText] = useState(() => list.join(separator))
  const textRef = useRef(text)
  const committed = useRef(JSON.stringify(list))
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const commitRef = useRef(commit)
  const separatorRef = useRef(separator)
  useEffect(() => {
    commitRef.current = commit
    separatorRef.current = separator
  })

  const save = useCallback((): string[] => {
    const next = parseStringList(listOf(textRef.current))
    const key = JSON.stringify(next)
    if (key !== committed.current) {
      committed.current = key
      commitRef.current(next)
    }
    return next
  }, [])

  const clearTimer = useCallback((): void => {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }, [])

  // The list changed somewhere else. Show it, unless a change is waiting to be saved.
  useEffect(() => {
    const key = JSON.stringify(list)
    if (key !== committed.current && timer.current === null) {
      committed.current = key
      textRef.current = list.join(separator)
      setText(textRef.current)
    }
  }, [list, separator])

  // Closing the panel must not lose a change that is still waiting.
  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current)
        timer.current = null
        save()
      }
    },
    [save],
  )

  const onChange = useCallback(
    (value: string): void => {
      textRef.current = value
      setText(value)
      clearTimer()
      timer.current = setTimeout(() => {
        timer.current = null
        save()
      }, DRAFT_COMMIT_MS)
    },
    [clearTimer, save],
  )

  const onBlur = useCallback((): void => {
    clearTimer()
    const next = save()
    textRef.current = next.join(separatorRef.current)
    setText(textRef.current)
  }, [clearTimer, save])

  return { text, onChange, onBlur }
}
