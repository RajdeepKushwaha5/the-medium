import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Keeps keyboard focus inside a dialog while it is open (Tab and Shift+Tab wrap around), and gives
 * focus back to whatever had it before the dialog opened when it closes. Escape calls `onEscape`.
 *
 * The control that opened the dialog is noted while the dialog renders, before its own
 * `autoFocus` field takes focus. `onEscape` may change on every render without disturbing focus.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, onEscape?: () => void): void {
  const opener = useRef<HTMLElement | null>(null)
  const wasActive = useRef(false)
  const escape = useRef(onEscape)
  useEffect(() => {
    escape.current = onEscape
  })

  // Render phase on purpose: by the time any effect runs, an autofocused field has moved focus.
  if (active && !wasActive.current) {
    wasActive.current = true
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  } else if (!active) {
    wasActive.current = false
  }

  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        escape.current?.()
        return
      }
      if (event.key !== 'Tab') return
      const root = ref.current
      if (!root) return
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (items.length === 0) {
        event.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      if (event.shiftKey && (current === first || !root.contains(current))) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && (current === last || !root.contains(current))) {
        event.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      const target = opener.current
      opener.current = null
      target?.focus()
    }
  }, [ref, active])
}
