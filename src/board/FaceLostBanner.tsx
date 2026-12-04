import { useEngineSnapshot } from '@/input/useEngine.ts'
import { Icon } from './icons.tsx'

export const FACE_LOST_TITLE = "I can't see your face."
export const FACE_LOST_BODY = 'The pointer is paused. Nothing will be chosen.'
export const CAMERA_STOPPED_TEXT = 'The camera stopped. Check that it is connected.'

/**
 * The pointer pauses and says so whenever the face is out of view (R15.1, R8). The board dims
 * behind it. It never covers a control that the mouse or keyboard could still use for long: it
 * is a banner across the top, and it does not take pointer events.
 */
export function FaceLostBanner() {
  const snap = useEngineSnapshot()
  if (snap.source !== 'camera') return null
  const cameraStopped = snap.status === 'error'
  if (!snap.faceWarning && !cameraStopped) return null
  return (
    <div role="status" data-face-lost className="pointer-events-none fixed inset-x-0 top-[var(--pad)] z-40 flex justify-center px-[var(--pad)]">
      <div className="fade-in flex max-w-[960px] items-center gap-4 rounded-2xl border-2 border-ember bg-wood-950 px-6 py-3 text-parchment shadow-2xl">
        <Icon name="pause" size={40} className="shrink-0 text-ember" />
        <div>
          <p className="t-partner">{FACE_LOST_TITLE}</p>
          <p className="t-body text-parchment-muted">{cameraStopped ? CAMERA_STOPPED_TEXT : FACE_LOST_BODY}</p>
          {cameraStopped && <p className="t-body text-parchment-muted">{FACE_LOST_BODY}</p>}
        </div>
      </div>
    </div>
  )
}
