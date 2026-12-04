import { MIN_BRIGHTNESS, MIN_FACE_WIDTH_FRACTION } from '@/input/calibration.ts'
import type { PositioningSnapshot } from '@/input/calibrationSource.ts'
export type QualityLabel = 'Good' | 'Move closer' | 'More light' | 'Face the screen'
export interface PositioningQuality {
  label: QualityLabel
  good: boolean
}
/**
 * The one word beside the camera preview (R7.1). It follows the same order as the hint under the
 * preview: no face, then too small, then too dark, otherwise good.
 */
export function positioningQuality(p: Pick<PositioningSnapshot, 'faceLost' | 'faceWidthFraction' | 'brightness'>): PositioningQuality {
  if (p.faceLost) return { label: 'Face the screen', good: false }
  if (p.faceWidthFraction < MIN_FACE_WIDTH_FRACTION) return { label: 'Move closer', good: false }
  if (p.brightness < MIN_BRIGHTNESS) return { label: 'More light', good: false }
  return { label: 'Good', good: true }
}
