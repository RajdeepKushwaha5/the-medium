import { describe, expect, it } from 'vitest'
import { MIN_BRIGHTNESS, MIN_FACE_WIDTH_FRACTION } from '@/input/calibration.ts'
import { positioningQuality } from './positioningQuality.ts'
const ok = { faceLost: false, faceWidthFraction: 0.4, brightness: 0.6 }
describe('positioningQuality (R7.1)', () => {
  it('is Good when the face is found, big enough and lit', () => {
    expect(positioningQuality(ok)).toEqual({ label: 'Good', good: true })
  })
  it('asks the person to face the screen when there is no face, whatever else is true', () => {
    expect(positioningQuality({ ...ok, faceLost: true, faceWidthFraction: 0, brightness: 0 }).label).toBe('Face the screen')
  })
  it('asks them to move closer below the minimum face width, and not at it', () => {
    expect(positioningQuality({ ...ok, faceWidthFraction: MIN_FACE_WIDTH_FRACTION - 0.01 }).label).toBe('Move closer')
    expect(positioningQuality({ ...ok, faceWidthFraction: MIN_FACE_WIDTH_FRACTION }).label).toBe('Good')
  })
  it('asks for more light below the minimum brightness, and not at it', () => {
    expect(positioningQuality({ ...ok, brightness: MIN_BRIGHTNESS - 0.01 }).label).toBe('More light')
    expect(positioningQuality({ ...ok, brightness: MIN_BRIGHTNESS }).label).toBe('Good')
  })
  it('puts size before light, like the hint', () => {
    expect(positioningQuality({ ...ok, faceWidthFraction: 0.05, brightness: 0.01 }).label).toBe('Move closer')
  })
  it('marks only Good as good', () => {
    expect(positioningQuality({ ...ok, brightness: 0 }).good).toBe(false)
  })
})
