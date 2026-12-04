import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/board/icons.tsx'
import { requestCamera, type CameraErrorKind, type CameraResult } from '@/input/camera.ts'
import { stepsForBrowser } from './browserSteps.ts'
/** What the camera screen can be showing. `error` carries which of the four failures it was. */
export type CameraPhase = { kind: 'intro' } | { kind: 'asking' } | { kind: 'error'; error: CameraErrorKind }
interface Props {
  onGranted: (stream: MediaStream) => void
  /** Use the board with a mouse, a keyboard or a switch instead of the camera (R6.2). */
  onMouse: () => void
  onBack: () => void
  /** Asks the browser for the camera. Tests give a fake. */
  request?: () => Promise<CameraResult>
  /** The browser's user agent, for the steps in the denied state. */
  userAgent?: string
  /** Ask at once, without the intro. Used after face tracking failed, when the permission is already given. */
  autoRequest?: boolean
}
interface ErrorCopy {
  heading: string
  cause: string
}
/** The three error headings differ on purpose, so a reader always knows which problem it is (R6.4 to R6.6). */
export const ERROR_COPY: Record<CameraErrorKind, ErrorCopy> = {
  PermissionDenied: {
    heading: 'The camera is blocked',
    cause: 'This browser is not letting The Medium use the camera.',
  },
  NoCameraFound: {
    heading: 'No camera found',
    cause: 'Connect a webcam to this device, then choose Try again.',
  },
  CameraInUse: {
    heading: 'The camera is busy',
    cause: 'Another app or browser tab is using the camera. Close it, then choose Try again.',
  },
  Unknown: {
    heading: 'The camera did not start',
    cause: 'Something went wrong while starting the camera. Choose Try again.',
  },
}
/** A large camera drawing for the left of the screen. Decorative. */
function CameraGlyph(): React.JSX.Element {
  return (
    <svg aria-hidden width="160" height="160" viewBox="0 0 160 160" fill="none" className="shrink-0">
      <rect x="14" y="40" width="132" height="92" rx="18" fill="var(--color-wood-700)" stroke="var(--color-brass-500)" strokeWidth="5" />
      <path d="M52 40l8-16h40l8 16" stroke="var(--color-brass-500)" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="80" cy="86" r="30" fill="var(--color-wood-950)" stroke="var(--color-brass-400)" strokeWidth="5" />
      <circle cx="80" cy="86" r="14" fill="var(--color-wood-800)" stroke="var(--color-glow)" strokeWidth="3" />
      <circle cx="70" cy="76" r="4" fill="var(--color-brass-200)" />
      <circle cx="128" cy="58" r="5" fill="var(--color-glow)" />
    </svg>
  )
}
/**
 * The camera screen (R6.1 to R6.6, design.md section 5.9). One frame for six states: intro, asking,
 * and four failures (blocked, no camera, busy, unknown). "Use the mouse instead" and "Back" are on
 * every state. While the browser's prompt is open the buttons are off and a status line says so.
 */
export default function CameraPermission({
  onGranted,
  onMouse,
  onBack,
  request = requestCamera,
  userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  autoRequest = false,
}: Props): React.JSX.Element {
  const [phase, setPhase] = useState<CameraPhase>(autoRequest ? { kind: 'asking' } : { kind: 'intro' })
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  async function ask(): Promise<void> {
    setPhase({ kind: 'asking' })
    const result = await request()
    if (result.ok) {
      onGranted(result.stream)
    } else if (mounted.current) {
      setPhase({ kind: 'error', error: result.error.kind })
    }
  }
  const startedAuto = useRef(false)
  useEffect(() => {
    if (!autoRequest || startedAuto.current) return
    startedAuto.current = true
    void ask()
  }, [autoRequest])
  const asking = phase.kind === 'asking'
  const error = phase.kind === 'error' ? phase.error : null
  const primaryLabel = error ? 'Try again' : 'Allow camera'
  const primary = (
    <button key="primary" type="button" disabled={asking} autoFocus={!asking} onClick={() => void ask()} className="plate-btn brass" data-action="primary">
      {primaryLabel}
    </button>
  )
  const mouse = (
    <button key="mouse" type="button" disabled={asking} onClick={onMouse} className="plate-btn plaque" data-action="mouse">
      Use the mouse instead
    </button>
  )
  const back = (
    <button key="back" type="button" disabled={asking} onClick={onBack} className="plate-btn plaque is-narrow" data-action="back">
      Back
    </button>
  )
  // With no camera at all, the mouse is the way forward, so it comes first (R6.5).
  const buttons = error === 'NoCameraFound' ? [mouse, primary, back] : [primary, mouse, back]
  return (
    <main className="wood onboard text-parchment" data-screen="camera" data-state={phase.kind === 'error' ? `error-${phase.error}` : phase.kind}>
      <h1 className="engraved t-display-lg">The Medium needs your camera</h1>
      <div className="onboard-row">
        <CameraGlyph />
        <div className="onboard-text">
          <p className="t-body">
            The Medium watches small head movements so you can choose words. No video is recorded or sent. The picture stays in this browser tab.
          </p>
          {phase.kind === 'asking' && (
            <div role="status" className="state-card is-calm">
              <div className="state-head">
                <span aria-hidden className="load-ring spin-ring" style={{ width: 40, height: 40, borderWidth: 6 }} />
                <h2 className="t-display-md">Asking your browser...</h2>
              </div>
              <p className="t-body">Choose Allow in the box at the top of this page.</p>
            </div>
          )}
          {phase.kind === 'error' && <ErrorCard kind={phase.error} userAgent={userAgent} />}
        </div>
      </div>
      <div className="onboard-actions">{buttons}</div>
    </main>
  )
}
function ErrorCard({ kind, userAgent }: { kind: CameraErrorKind; userAgent: string }): ReactNode {
  const copy = ERROR_COPY[kind]
  const browser = kind === 'PermissionDenied' ? stepsForBrowser(userAgent) : null
  return (
    <div role="alert" className="state-card">
      <div className="state-head">
        <span aria-hidden className="text-ember">
          <Icon name="warning" size={40} />
        </span>
        <h2 className="t-display-md">{copy.heading}</h2>
      </div>
      <p className="t-body">{copy.cause}</p>
      {browser && (
        <>
          {browser.label && <p className="t-caption text-parchment-muted">Steps for {browser.label}:</p>}
          <ol className="t-body">
            {browser.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
