import { useRef, useState, type FormEvent } from 'react'
import { useFocusTrap } from '@/app/useFocusTrap.ts'

interface TypeDialogProps {
  open: boolean
  /** Called with the trimmed text. Empty text is never sent. */
  onSubmit: (text: string) => void
  onClose: () => void
}

/**
 * For a caregiver to type what the partner said, when the microphone cannot (R8.5). It is
 * keyboard operated: Enter sends, Escape cancels, Tab stays inside. The field is the one text
 * input on the board and is exempt from the 120 px rule (R16.6); its buttons are not.
 */
export function TypeDialog({ open, onSubmit, onClose }: TypeDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  useFocusTrap(panelRef, open, onClose)
  if (!open) return null

  function submit(event: FormEvent): void {
    event.preventDefault()
    const clean = text.trim()
    if (!clean) return
    onSubmit(clean)
    setText('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-scrim p-6">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="type-title"
        className="wood slide-in w-full max-w-3xl rounded-3xl border-2 border-brass-500 p-8"
      >
        <form onSubmit={submit} className="flex flex-col gap-6">
          <h2 id="type-title" className="engraved t-display-md">Type what they said</h2>
          <label className="flex flex-col gap-2">
            <span className="t-body text-parchment-muted">Press Enter to show replies for it.</span>
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="t-body min-h-16 rounded-xl border-2 border-brass-500 bg-wood-950 px-4 text-parchment placeholder:text-parchment-muted"
              placeholder="Do you want some tea?"
            />
          </label>
          <div className="flex flex-wrap gap-4">
            <button type="submit" className="tile brass t-key-label min-h-[120px] min-w-[240px]">
              Show replies
            </button>
            <button type="button" onClick={onClose} className="tile plaque t-key-label min-h-[120px] min-w-[240px]">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
