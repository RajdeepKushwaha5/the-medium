/**
 * CalibrationFlow.tsx
 * Five-point calibration UI.
 *
 * Covers R5.0 (positioning step), R5.1 (5-dot sequence), R5.6 (summary/accept/redo).
 * The actual pose recording and blink observation happen in calibration.ts;
 * this component drives the sequence and collects samples from the input engine.
 */

import { useState, useEffect, useRef, useCallback } from 'react'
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

// ---------------------------------------------------------------------------
// Dot positions on screen (percentage of container)
// ---------------------------------------------------------------------------

const DOT_POSITIONS: Record<DotId, { x: number; y: number }> = {
  centre:      { x: 50, y: 50 },
  topLeft:     { x: 15, y: 15 },
  topRight:    { x: 85, y: 15 },
  bottomLeft:  { x: 15, y: 85 },
  bottomRight: { x: 85, y: 85 },
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PoseSource {
  /** Current head pose from the input engine. */
  getPose: () => PoseSample & { faceLost: boolean }
  /** Current blink scores (0-1) for each eye. */
  getBlinks: () => { blinkLeft: number; blinkRight: number }
}

interface Props {
  poseSource: PoseSource
  onComplete: (data: CalibrationData) => void
  onSkip?: () => void
}

// ---------------------------------------------------------------------------
// Step types
// ---------------------------------------------------------------------------

type Step = 'positioning' | 'dot' | 'summary'

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CalibrationFlow({ poseSource, onComplete, onSkip }: Props): React.JSX.Element {
  const [step, setStep] = useState<Step>('positioning')
  const [dotIndex, setDotIndex] = useState(0)
  const [dotPoses, setDotPoses] = useState<Partial<DotPoses>>({})
  const [stable, setStable] = useState(false)
  const [progress, setProgress] = useState(0) // 0-100 for progress ring

  // Passive blink / open-eye observation (runs throughout calibration)
  const blinkObserverRef = useRef(createBlinkObserver())
  const openEyeScoresRef = useRef<number[]>([])

  // Rolling pose sample buffer for stability detection
  const sampleBufferRef = useRef<PoseSample[]>([])

  // Same data as dotPoses, readable inside the rAF loop without a stale closure
  const dotPosesRef = useRef<Partial<DotPoses>>({})

  // Assembled result for the summary step
  const [result, setResult] = useState<CalibrationData | null>(null)

  // Face guide hints for the positioning step
  const [hint, setHint] = useState('')

  const currentDotId: DotId | undefined = DOT_SEQUENCE[dotIndex]
  const dotPos = currentDotId ? DOT_POSITIONS[currentDotId] : undefined

  // ---------------------------------------------------------------------------
  // rAF loop — runs during 'dot' step
  // ---------------------------------------------------------------------------

  const rafRef = useRef<number | null>(null)
  const dwellStartRef = useRef<number | null>(null)

  const runDotStep = useCallback(() => {
    const { faceLost, yaw, pitch } = poseSource.getPose()
    const { blinkLeft, blinkRight } = poseSource.getBlinks()

    // Passive blink observation: collect open-eye baseline + blink durations
    if (!faceLost) {
      openEyeScoresRef.current.push(Math.min(blinkLeft, blinkRight))
      blinkObserverRef.current.onFrame(blinkLeft, blinkRight, performance.now())
      sampleBufferRef.current.push({ yaw, pitch })
      // Keep buffer bounded
      if (sampleBufferRef.current.length > 120) {
        sampleBufferRef.current = sampleBufferRef.current.slice(-120)
      }
    }

    // A corner dot only counts after the head has actually turned toward it;
    // otherwise someone resting at the centre would record every dot there.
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
      if (dwellStartRef.current === null) {
        dwellStartRef.current = performance.now()
      }
      const elapsed = performance.now() - dwellStartRef.current
      const pct = Math.min(100, (elapsed / 1000) * 100)
      setProgress(pct)

      if (elapsed >= 1000) {
        // Record the dot
        const recentSamples = sampleBufferRef.current.slice(-30)
        const avgYaw =
          recentSamples.reduce((s, p) => s + p.yaw, 0) / recentSamples.length
        const avgPitch =
          recentSamples.reduce((s, p) => s + p.pitch, 0) / recentSamples.length

        const dotId = DOT_SEQUENCE[dotIndex]
        if (dotId) {
          dotPosesRef.current = { ...dotPosesRef.current, [dotId]: { yaw: avgYaw, pitch: avgPitch } }
          setDotPoses(dotPosesRef.current)
        }

        dwellStartRef.current = null
        sampleBufferRef.current = []
        setProgress(0)
        setStable(false)

        if (dotIndex < DOT_SEQUENCE.length - 1) {
          setDotIndex((i) => i + 1)
        } else {
          // All dots recorded — build result
          if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
          rafRef.current = null
          setStep('summary')
        }
      }
    }

    rafRef.current = requestAnimationFrame(runDotStep)
  }, [dotIndex, poseSource, currentDotId])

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

  // ---------------------------------------------------------------------------
  // Positioning step: show face guide hints
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (step !== 'positioning') return
    const interval = setInterval(() => {
      const { faceLost } = poseSource.getPose()
      if (faceLost) {
        setHint('Face the screen and move a little closer')
      } else {
        setHint('Face detected. Tap "Start" when you are ready.')
      }
    }, 500)
    return () => clearInterval(interval)
  }, [step, poseSource])

  // ---------------------------------------------------------------------------
  // Accept / save
  // ---------------------------------------------------------------------------

  async function handleAccept(): Promise<void> {
    if (!result) return
    try {
      await saveCalibration(result)
    } catch (err) {
      // Storage can be blocked (private mode). Still use the calibration for this session.
      console.warn('[planchette] could not save calibration:', err)
    }
    onComplete(result)
  }

  const usable = result ? isCalibrationUsable(result.pointer) : false

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (step === 'positioning') {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-6 p-8"
        style={{ background: 'var(--color-wood)', color: 'var(--color-text)' }}
      >
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-brass)' }}>
          Camera positioning
        </h1>
        <p className="max-w-sm text-center">{hint || 'Checking camera…'}</p>
        <div className="flex gap-4 mt-4">
          <button
            type="button"
            className="px-6 py-3 rounded-lg font-semibold"
            style={{ background: 'var(--color-brass)', color: 'var(--color-wood)', minWidth: 120, minHeight: 56 }}
            onClick={() => setStep('dot')}
          >
            Start calibration
          </button>
          {onSkip && (
            <button
              type="button"
              className="px-6 py-3 rounded-lg"
              style={{ background: 'var(--color-surface)', color: 'var(--color-text)', minWidth: 120, minHeight: 56 }}
              onClick={onSkip}
            >
              Skip (use defaults)
            </button>
          )}
        </div>
      </div>
    )
  }

  if (step === 'dot' && dotPos && currentDotId) {
    return (
      <div
        className="min-h-screen relative"
        style={{ background: 'var(--color-wood)', color: 'var(--color-text)' }}
      >
        <p className="absolute top-4 left-0 right-0 text-center">
          Point your head at the glowing dot and hold still
          {' '}({dotIndex + 1} / {DOT_SEQUENCE.length})
        </p>

        {/* Glowing dot */}
        <div
          role="img"
          aria-label={`Calibration dot ${dotIndex + 1} of ${DOT_SEQUENCE.length}`}
          style={{
            position: 'absolute',
            left: `${dotPos.x}%`,
            top: `${dotPos.y}%`,
            transform: 'translate(-50%, -50%)',
            width: 40,
            height: 40,
            borderRadius: '50%',
            background: stable ? 'var(--color-glow)' : 'var(--color-brass)',
            boxShadow: stable ? '0 0 24px var(--color-glow)' : 'none',
            transition: 'background 0.2s, box-shadow 0.2s',
          }}
        />

        {/* Progress ring hint */}
        {stable && (
          <p
            style={{ position: 'absolute', left: '50%', bottom: '10%', transform: 'translateX(-50%)' }}
          >
            Hold still… {Math.round(progress)}%
          </p>
        )}
      </div>
    )
  }

  if (step === 'summary' && result) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-6 p-8"
        style={{ background: 'var(--color-wood)', color: 'var(--color-text)' }}
      >
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-brass)' }}>
          Calibration complete
        </h1>
        <ul className="text-sm flex flex-col gap-1">
          <li>Yaw range: {result.pointer.yawLeft.toFixed(1)}° to {result.pointer.yawRight.toFixed(1)}°</li>
          <li>Pitch range: {result.pointer.pitchTop.toFixed(1)}° to {result.pointer.pitchBottom.toFixed(1)}°</li>
          <li>Long-blink hold: {result.longBlinkThresholdMs} ms</li>
          <li>Closed threshold: {result.blinkClosedThreshold.toFixed(2)}</li>
        </ul>
        {!usable && (
          <p role="alert" className="max-w-sm text-center" style={{ color: 'var(--color-warning)' }}>
            The head movement was too small to steer with. Please redo it and turn a little further toward each dot.
          </p>
        )}
        <div className="flex gap-4 mt-4">
          <button
            type="button"
            className="px-6 py-3 rounded-lg font-semibold"
            style={{ background: 'var(--color-brass)', color: 'var(--color-wood)', minWidth: 120, minHeight: 56 }}
            disabled={!usable}
            onClick={() => void handleAccept()}
          >
            Accept
          </button>
          <button
            type="button"
            className="px-6 py-3 rounded-lg"
            style={{ background: 'var(--color-surface)', color: 'var(--color-text)', minWidth: 120, minHeight: 56 }}
            onClick={() => {
              setDotIndex(0)
              setDotPoses({})
              dotPosesRef.current = {}
              blinkObserverRef.current.reset()
              openEyeScoresRef.current = []
              sampleBufferRef.current = []
              setResult(null)
              setStep('dot')
            }}
          >
            Redo
          </button>
        </div>
      </div>
    )
  }

  return <div style={{ background: 'var(--color-wood)', minHeight: '100vh' }} />
}
