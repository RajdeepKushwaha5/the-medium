/**
 * calibrationSource.ts
 * What the calibration screen may ask the input engine for (board-ui R22). The screen gets head
 * pose, blink scores, a positioning summary and a live preview, and never touches camera pixels,
 * the engine's video element, or the stream itself.
 */
import { computePositioningHint, type PoseSample } from './calibration.ts'
import type { RawInputFrame } from './faceTracking.ts'

export interface PositioningSnapshot {
  /** True when no face was found in the latest frame. */
  faceLost: boolean
  /** Face width as a fraction of the picture width, 0 to 1. 0 when the face is lost. */
  faceWidthFraction: number
  /** Mean picture brightness, 0 to 1. */
  brightness: number
  /** Plain words for the person setting up the camera, from computePositioningHint. */
  hint: string
}

export interface CalibrationSource {
  /** Current head pose. `faceLost` is true, with zero angles, when there is no frame yet. */
  getPose(): PoseSample & { faceLost: boolean }
  /** Current blink scores, 0 (open) to 1 (closed). */
  getBlinks(): { blinkLeft: number; blinkRight: number }
  getPositioning(): PositioningSnapshot
  /**
   * Shows the live camera in the given element and starts measuring brightness.
   * The returned function detaches the picture and stops measuring.
   */
  attachPreview(target: HTMLVideoElement): () => void
}

/** The part of the engine this module needs. The real engine and test fakes both fit. */
export interface CalibrationEngine {
  getRawFrame(): RawInputFrame | null
  getFaceWidthFraction(): number
  attachPreview(target: HTMLVideoElement): () => void
  readonly brightness: {
    readonly value: number
    subscribe(fn: (value: number) => void): () => void
  }
}

export function createCalibrationSource(engine: CalibrationEngine): CalibrationSource {
  return {
    getPose() {
      const raw = engine.getRawFrame()
      return raw ? { yaw: raw.yaw, pitch: raw.pitch, faceLost: raw.faceLost } : { yaw: 0, pitch: 0, faceLost: true }
    },
    getBlinks() {
      const raw = engine.getRawFrame()
      return { blinkLeft: raw?.blinkLeft ?? 0, blinkRight: raw?.blinkRight ?? 0 }
    },
    getPositioning() {
      const faceLost = engine.getRawFrame()?.faceLost ?? true
      const faceWidthFraction = engine.getFaceWidthFraction()
      const brightness = engine.brightness.value
      return { faceLost, faceWidthFraction, brightness, hint: computePositioningHint(faceLost, faceWidthFraction, brightness) }
    },
    attachPreview(target) {
      const detachPicture = engine.attachPreview(target)
      // Measuring runs only while a preview is attached (R22.2, R22.4).
      const stopMeasuring = engine.brightness.subscribe(() => undefined)
      let done = false
      return () => {
        if (done) return
        done = true
        detachPicture()
        stopMeasuring()
      }
    },
  }
}
