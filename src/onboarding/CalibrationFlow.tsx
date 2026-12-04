/**
 * CalibrationFlow.tsx
 * Five-point calibration UI (board-ui R7, design.md section 5.10): the positioning step with a
 * mirrored preview and a quality word, the five dots with a progress ring and five pips, and the
 * summary with a verdict, a small diagram and the learned numbers.
 * Pose recording and blink observation live in src/input/calibration.ts and are unchanged.
 */
import { useState, useEffect, useRef, useCallback } from 'react'
import { useDensityValue } from '@/app/density.ts'
import { Icon } from '@/board/icons.tsx'
import {
  DOT_SEQUENCE,
  isPoseStable,
  isFarFromCentre,
  isCalibrationUsable,
  assembleCalibrationData,
  createBlinkObserver,
  type DotId,
  type DotPoses,
  type PoseSample,
} from '@/input/calibration.ts'
import { saveCalibration, type CalibrationData } from '@/profile/profile.ts'
import { CALIBRATION_DOT_INSET } from '@/input/pointer.ts'
import type { CalibrationSource } from '@/input/calibrationSource.ts'
import { DotRing } from './DotRing.tsx'
import { positioningQuality, type PositioningQuality } from './positioningQuality.ts'
// ---------------------------------------------------------------------------
// Dot positions on screen (percentage of container)
// ---------------------------------------------------------------------------
// Must match the inset the pointer mapping assumes.
const NEAR = CALIBRATION_DOT_INSET * 100
const FAR = 100 - NEAR
const DOT_POSITIONS: Record<DotId, { x: number; y: number }> = {
  centre:      { x: 50, y: 50 },
  topLeft:     { x: NEAR, y: NEAR },
  topRight:    { x: FAR, y: NEAR },
  bottomLeft:  { x: NEAR, y: FAR },
  bottomRight: { x: FAR, y: FAR },
}
/** A dot not reached after this long gets a hint in words (R7.5). The hint changes no threshold. */
export const DOT_HINT_AFTER_MS = 10_000
export const FACE_LOST_TEXT = "I can't see your face. Please look at the screen."
export const DOT_HINT_TEXT = 'Turn a little further toward the dot.'
export const DOT_INSTRUCTION = 'Turn your head toward the glowing dot and hold still'
export const READY_VERDICT = 'Ready. The board will follow your head comfortably.'
export const TOO_SMALL_VERDICT = 'The movement was too small to steer with. Turn a little further toward each dot, or use this small range as it is.'
export const ACCEPT_SMALL_RANGE_LABEL = 'Use this range anyway'
export const ACCEPT_SMALL_RANGE_HINT = 'The board will still work, scaled to this smaller movement. Glance and switch mode, in Settings, also need only a small movement or one press.'
// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface Props {
  /** Pose, blinks, positioning and the live preview, all from src/input (R22). */
  source: CalibrationSource
  onComplete: (data: CalibrationData) => void
  onSkip?: () => void
}
type Step = 'positioning' | 'dot' | 'summary'
// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------
/** Five pips: a check mark for a recorded dot, the number otherwise, a ring on the current one (R7.2, R7.3). */
function Pips({ index }: { index: number }): React.JSX.Element {
  return (
    <ol aria-hidden className="flex items-center gap-3" data-pips>
      {DOT_SEQUENCE.map((id, i) => (
        <li key={id} data-pip={i < index ? 'done' : i === index ? 'now' : 'todo'} className={`pip${i < index ? ' is-done' : ''}${i === index ? ' is-now' : ''}`}>
          {i < index ? <Icon name="check" size={22} /> : i + 1}
        </li>
      ))}
    </ol>
  )
}
/** A small picture of the five recorded head positions, scaled to fit (design.md section 5.10). */
function PointsDiagram({ dots }: { dots: Partial<DotPoses> }): React.JSX.Element {
  const W = 260
  const H = 180
  const pad = 22
  const points = DOT_SEQUENCE.map((id) => dots[id]).filter((p): p is PoseSample => p !== undefined)
  const ys = points.map((p) => p.yaw)
  const ps = points.map((p) => p.pitch)
  const minYaw = Math.min(...ys, -1)
  const maxYaw = Math.max(...ys, 1)
  const minPitch = Math.min(...ps, -1)
  const maxPitch = Math.max(...ps, 1)
  const x = (yaw: number): number => pad + ((yaw - minYaw) / (maxYaw - minYaw)) * (W - 2 * pad)
  const y = (pitch: number): number => pad + ((pitch - minPitch) / (maxPitch - minPitch)) * (H - 2 * pad)
  return (
    <svg role="img" aria-label="The five head positions that were recorded" width={W} height={H} viewBox={`0 0 ${W} ${H}`} data-diagram className="shrink-0">
      <rect x="2" y="2" width={W - 4} height={H - 4} rx="14" fill="#0a0502" stroke="#c9963b" strokeWidth="3" />
      {points.length === DOT_SEQUENCE.length && (
        <path d={`M${x(dots.topLeft?.yaw ?? 0)} ${y(dots.topLeft?.pitch ?? 0)} L${x(dots.topRight?.yaw ?? 0)} ${y(dots.topRight?.pitch ?? 0)} L${x(dots.bottomRight?.yaw ?? 0)} ${y(dots.bottomRight?.pitch ?? 0)} L${x(dots.bottomLeft?.yaw ?? 0)} ${y(dots.bottomLeft?.pitch ?? 0)} Z`} fill="none" stroke="#7a5a22" strokeWidth="2" strokeDasharray="6 5" />
      )}
      {points.map((p, i) => (
        <circle key={i} cx={x(p.yaw)} cy={y(p.pitch)} r="9" fill="#e2b85c" stroke="#fbe7b4" strokeWidth="2" />
      ))}
    </svg>
  )
}
// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function CalibrationFlow({ source, onComplete, onSkip }: Props): React.JSX.Element {
  const density = useDensityValue()
  const [step, setStep] = useState<Step>('positioning')
  const [dotIndex, setDotIndex] = useState(0)
  const [dotPoses, setDotPoses] = useState<Partial<DotPoses>>({})
  const [stable, setStable] = useState(false)
  const [progress, setProgress] = useState(0)
  const [faceLostNow, setFaceLostNow] = useState(false)
  const [showHint, setShowHint] = useState(false)
  // R7.1 positioning state: the hint line and the quality word
  const [hint, setHint] = useState('')
  const [quality, setQuality] = useState<PositioningQuality>({ label: 'Face the screen', good: false })
  const positioningRafRef = useRef<number | null>(null)
  // Passive blink / open-eye observation
  const blinkObserverRef = useRef(createBlinkObserver())
  const openEyeScoresRef = useRef<number[]>([])
  // Rolling pose sample buffer for stability detection
  const sampleBufferRef = useRef<PoseSample[]>([])
  // Stale-closure-safe reference to dotPoses
  const dotPosesRef = useRef<Partial<DotPoses>>({})
  /** When the current dot was first shown, or last had a face to look at. The 10 s hint counts from here. */
  const dotShownAtRef = useRef<number | null>(null)
  const [result, setResult] = useState<CalibrationData | null>(null)
  // The preview element. The engine attaches the live camera to it; this screen never reads pixels (R22.3).
  const [previewEl, setPreviewEl] = useState<HTMLVideoElement | null>(null)
  useEffect(() => {
    if (!previewEl) return
    return source.attachPreview(previewEl)
  }, [previewEl, source])
  const currentDotId: DotId | undefined = DOT_SEQUENCE[dotIndex]
  const dotPos = currentDotId ? DOT_POSITIONS[currentDotId] : undefined
  // ---------------------------------------------------------------------------
  // R7.1: Positioning step rAF: updates the hint and the quality word from the live picture
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (step !== 'positioning') return
    function tick(): void {
      const p = source.getPositioning()
      setHint(p.hint)
      const q = positioningQuality(p)
      setQuality((prev) => (prev.label === q.label ? prev : q))
      positioningRafRef.current = requestAnimationFrame(tick)
    }
    positioningRafRef.current = requestAnimationFrame(tick)
    return () => {
      if (positioningRafRef.current !== null) cancelAnimationFrame(positioningRafRef.current)
    }
  }, [step, source])
  // ---------------------------------------------------------------------------
  // rAF loop: runs during 'dot' step
  // ---------------------------------------------------------------------------
  const rafRef = useRef<number | null>(null)
  const dwellStartRef = useRef<number | null>(null)
  const runDotStep = useCallback(() => {
    const { faceLost, yaw, pitch } = source.getPose()
    const { blinkLeft, blinkRight } = source.getBlinks()
    const now = performance.now()
    setFaceLostNow(faceLost)
    // The 10 s clock only runs while there is a face to look at (R7.4, R7.5).
    if (dotShownAtRef.current === null || faceLost) dotShownAtRef.current = now
    setShowHint(!faceLost && now - dotShownAtRef.current >= DOT_HINT_AFTER_MS)
    if (!faceLost) {
      openEyeScoresRef.current.push(Math.min(blinkLeft, blinkRight))
      blinkObserverRef.current.onFrame(blinkLeft, blinkRight, now)
      sampleBufferRef.current.push({ yaw, pitch })
      if (sampleBufferRef.current.length > 120) {
        sampleBufferRef.current = sampleBufferRef.current.slice(-120)
      }
    }
    const centre = dotPosesRef.current.centre
    const movedEnough =
      currentDotId === 'centre' || !centre || isFarFromCentre({ yaw, pitch }, centre)
    const isStable =
      !faceLost &&
      movedEnough &&
      isPoseStable(sampleBufferRef.current, 1000, 1.5, 16)
    setStable(isStable)
    if (!isStable) {
      dwellStartRef.current = null
      setProgress(0)
    } else {
      if (dwellStartRef.current === null) dwellStartRef.current = now
      const elapsed = now - dwellStartRef.current
      setProgress(Math.min(100, (elapsed / 1000) * 100))
      if (elapsed >= 1000) {
        const recentSamples = sampleBufferRef.current.slice(-30)
        const avgYaw = recentSamples.reduce((s, p) => s + p.yaw, 0) / recentSamples.length
        const avgPitch = recentSamples.reduce((s, p) => s + p.pitch, 0) / recentSamples.length
        const dotId = DOT_SEQUENCE[dotIndex]
        if (dotId) {
          dotPosesRef.current = { ...dotPosesRef.current, [dotId]: { yaw: avgYaw, pitch: avgPitch } }
          setDotPoses({ ...dotPosesRef.current })
        }
        dwellStartRef.current = null
        dotShownAtRef.current = null
        sampleBufferRef.current = []
        setProgress(0)
        setStable(false)
        setShowHint(false)
        if (dotIndex < DOT_SEQUENCE.length - 1) {
          setDotIndex((i) => i + 1)
        } else {
          if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
          rafRef.current = null
          setStep('summary')
          return
        }
      }
    }
    rafRef.current = requestAnimationFrame(runDotStep)
  }, [dotIndex, source, currentDotId])
  useEffect(() => {
    if (step !== 'dot') return
    rafRef.current = requestAnimationFrame(runDotStep)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [step, runDotStep])
  // ---------------------------------------------------------------------------
  // Build result when all dots are recorded
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (step !== 'summary') return
    const allDots = dotPoses as DotPoses
    const data = assembleCalibrationData(
      allDots,
      blinkObserverRef.current.getBlinks(),
      openEyeScoresRef.current,
    )
    setResult(data)
  }, [step, dotPoses])
  /** Forget every recording and start again from dot 1 (R7.8). */
  const resetRun = useCallback((next: Step) => {
    setDotIndex(0)
    setDotPoses({})
    dotPosesRef.current = {}
    blinkObserverRef.current.reset()
    openEyeScoresRef.current = []
    sampleBufferRef.current = []
    dwellStartRef.current = null
    dotShownAtRef.current = null
    setStable(false)
    setProgress(0)
    setShowHint(false)
    setFaceLostNow(false)
    setResult(null)
    setStep(next)
  }, [])
  // ---------------------------------------------------------------------------
  // Accept / save
  // ---------------------------------------------------------------------------
  async function handleAccept(): Promise<void> {
    if (!result) return
    try {
      await saveCalibration(result)
    } catch (err) {
      console.warn('[planchette] could not save calibration:', err)
    }
    onComplete(result)
  }
  const usable = result ? isCalibrationUsable(result.pointer) : false
  // ---------------------------------------------------------------------------
  // Positioning step
  // ---------------------------------------------------------------------------
  if (step === 'positioning') {
    const compact = density === 'compact'
    const width = compact ? 400 : 480
    const height = compact ? 300 : 360
    return (
      <main className="wood onboard text-parchment" data-screen="calibration" data-step="positioning">
        <h1 className="engraved t-display-lg">Camera positioning</h1>
        <div className="onboard-row">
          <div aria-label="Camera preview" className="preview-frame shrink-0" style={{ width, height }}>
            <video
              ref={setPreviewEl}
              autoPlay
              playsInline
              muted
              aria-hidden="true"
              style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
            />
            {/* Face guide oval */}
            <svg aria-hidden className="absolute inset-0 z-10 size-full" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid meet" style={{ pointerEvents: 'none' }}>
              <ellipse cx="120" cy="90" rx="52" ry="68" fill="none" stroke="#e2b85c" strokeWidth="2.5" strokeDasharray="7 5" />
            </svg>
          </div>
          <div className="onboard-text" style={{ maxWidth: 360 }}>
            <div aria-live="polite" data-quality>
              <span className={`quality ${quality.good ? 'is-good' : 'is-fix'}`}>
                <Icon name={quality.good ? 'check' : 'warning'} size={26} />
                <span>{quality.label}</span>
              </span>
            </div>
            <p role="status" className="t-body" style={{ minHeight: '3em' }}>
              {hint || 'Starting camera\u2026'}
            </p>
            <button type="button" autoFocus className="plate-btn brass" style={{ minWidth: 320 }} onClick={() => resetRun('dot')}>
              Start calibration
            </button>
            {onSkip && (
              <button type="button" className="plate-btn plaque" style={{ minWidth: 320 }} onClick={onSkip}>
                Skip and use defaults
              </button>
            )}
          </div>
        </div>
      </main>
    )
  }
  // ---------------------------------------------------------------------------
  // Dot step
  // ---------------------------------------------------------------------------
  if (step === 'dot' && dotPos && currentDotId) {
    const message = faceLostNow ? FACE_LOST_TEXT : showHint ? DOT_HINT_TEXT : ''
    return (
      <main className="wood relative h-dvh overflow-hidden text-parchment" data-screen="calibration" data-step="dot" data-dot-index={dotIndex}>
        <div className="absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-3 px-6 pt-5 text-center">
          <div className="flex items-center gap-4">
            <Pips index={dotIndex} />
            <p className="t-body font-bold" data-dot-count>
              Dot {dotIndex + 1} of {DOT_SEQUENCE.length}
            </p>
          </div>
          <p className="t-partner">{DOT_INSTRUCTION}</p>
          <div role="status" data-dot-status className={message && faceLostNow ? 'panel-alert t-partner' : message ? 't-body text-glow' : ''}>
            {message}
          </div>
        </div>
        <div
          style={{ position: 'absolute', left: `${dotPos.x}%`, top: `${dotPos.y}%`, transform: 'translate(-50%, -50%)', width: 160, height: 160 }}
        >
          <div
            key={dotIndex}
            role="img"
            aria-label={`Calibration dot ${dotIndex + 1} of ${DOT_SEQUENCE.length}`}
            data-dot
            data-lost={faceLostNow || undefined}
            className="dot-enter absolute inset-0"
            style={{ opacity: faceLostNow ? 0.45 : 1 }}
          >
            <div aria-hidden className="dot-breathe absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgb(255 210 122 / 0.45), transparent 68%)' }} />
            <DotRing progress={faceLostNow ? 0 : progress / 100} />
            <div
              aria-hidden
              className="absolute rounded-full"
              style={{
                left: 32,
                top: 32,
                width: 96,
                height: 96,
                background: 'radial-gradient(circle at 35% 30%, #fbe7b4, #e2b85c 55%, #c9963b)',
                border: '3px solid #fbe7b4',
                boxShadow: stable ? '0 0 44px 8px rgb(255 210 122 / 0.7)' : '0 0 28px 2px rgb(255 200 110 / 0.45)',
              }}
            >
              <div className="absolute rounded-full" style={{ left: 31, top: 31, width: 28, height: 28, background: '#0a0502', border: '2px solid #7a5a22' }} />
            </div>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center pb-5">
          <button type="button" className="plate-btn plaque is-narrow" onClick={() => resetRun('positioning')}>
            Back to positioning
          </button>
        </div>
      </main>
    )
  }
  // ---------------------------------------------------------------------------
  // Summary step
  // ---------------------------------------------------------------------------
  if (step === 'summary' && result) {
    const accept = (
      <button key="accept" type="button" autoFocus={usable} className="plate-btn brass" style={{ minWidth: 320 }} onClick={() => void handleAccept()}>
        {usable ? 'Accept and start' : ACCEPT_SMALL_RANGE_LABEL}
      </button>
    )
    const redo = (
      <button key="redo" type="button" autoFocus={!usable} className="plate-btn plaque is-narrow" onClick={() => resetRun('dot')}>
        Redo
      </button>
    )
    return (
      <main className="wood onboard text-parchment" data-screen="calibration" data-step="summary" data-usable={usable}>
        <div className="flex items-center gap-4">
          <span aria-hidden className="inline-flex size-16 items-center justify-center rounded-full bg-brass-300 text-wood-900">
            <Icon name={usable ? 'check' : 'warning'} size={36} />
          </span>
          <h1 className="engraved t-display-lg">{usable ? 'Calibrated' : 'A small range was recorded'}</h1>
        </div>
        {usable ? (
          <p className="t-body" data-verdict>
            {READY_VERDICT}
          </p>
        ) : (
          <>
            <p role="alert" className="panel-alert t-body max-w-2xl" data-verdict>
              {TOO_SMALL_VERDICT}
            </p>
            <p className="t-body max-w-2xl" data-small-range-hint>
              {ACCEPT_SMALL_RANGE_HINT}
            </p>
          </>
        )}
        <div className="onboard-row" style={{ gap: 32 }}>
          <PointsDiagram dots={dotPoses} />
          <dl className="t-body flex flex-col gap-2 text-left" data-numbers>
            <div>
              <dt className="inline font-bold">Yaw range </dt>
              <dd className="inline">{result.pointer.yawLeft.toFixed(1)}° to {result.pointer.yawRight.toFixed(1)}°</dd>
            </div>
            <div>
              <dt className="inline font-bold">Pitch range </dt>
              <dd className="inline">{result.pointer.pitchTop.toFixed(1)}° to {result.pointer.pitchBottom.toFixed(1)}°</dd>
            </div>
            <div>
              <dt className="inline font-bold">Long blink hold </dt>
              <dd className="inline">{result.longBlinkThresholdMs} ms</dd>
            </div>
            <div>
              <dt className="inline font-bold">Closed threshold </dt>
              <dd className="inline">{result.blinkClosedThreshold.toFixed(2)}</dd>
            </div>
          </dl>
        </div>
        <div className="onboard-actions">{usable ? [accept, redo] : [redo, accept]}</div>
      </main>
    )
  }
  return <div style={{ background: 'var(--color-wood-900)', minHeight: '100vh' }} />
}
