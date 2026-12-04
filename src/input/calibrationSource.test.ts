import { describe, expect, it, vi } from 'vitest'
import { MIN_BRIGHTNESS, MIN_FACE_WIDTH_FRACTION, computePositioningHint } from './calibration.ts'
import { createCalibrationSource, type CalibrationEngine } from './calibrationSource.ts'
import type { RawInputFrame } from './faceTracking.ts'

function frame(over: Partial<RawInputFrame> = {}): RawInputFrame {
  return { yaw: 3, pitch: -2, blinkLeft: 0.1, blinkRight: 0.2, faceLost: false, timestampMs: 1, ...over }
}

interface FakeOptions {
  raw?: RawInputFrame | null
  width?: number
  brightness?: number
}

function fakeEngine(options: FakeOptions = {}) {
  const sampler = {
    value: options.brightness ?? 0.6,
    subscribers: 0,
    subscribe: vi.fn((): (() => void) => {
      sampler.subscribers += 1
      return () => {
        sampler.subscribers -= 1
      }
    }),
  }
  const detach = vi.fn()
  const engine: CalibrationEngine = {
    getRawFrame: () => (options.raw === undefined ? frame() : options.raw),
    getFaceWidthFraction: () => options.width ?? 0.4,
    attachPreview: vi.fn(() => detach),
    brightness: sampler,
  }
  return { engine, sampler, detach }
}

describe('getPose and getBlinks (R22.1)', () => {
  it('returns the latest pose and blinks', () => {
    const { engine } = fakeEngine()
    const source = createCalibrationSource(engine)
    expect(source.getPose()).toEqual({ yaw: 3, pitch: -2, faceLost: false })
    expect(source.getBlinks()).toEqual({ blinkLeft: 0.1, blinkRight: 0.2 })
  })

  it('reports a lost face with zeros before the first frame, as the screen did before', () => {
    const { engine } = fakeEngine({ raw: null })
    const source = createCalibrationSource(engine)
    expect(source.getPose()).toEqual({ yaw: 0, pitch: 0, faceLost: true })
    expect(source.getBlinks()).toEqual({ blinkLeft: 0, blinkRight: 0 })
  })
})

describe('getPositioning hints (R22.1)', () => {
  it('says "Face the screen" when the face is lost', () => {
    const { engine } = fakeEngine({ raw: frame({ faceLost: true }), width: 0 })
    expect(createCalibrationSource(engine).getPositioning()).toEqual({
      faceLost: true,
      faceWidthFraction: 0,
      brightness: 0.6,
      hint: 'Face the screen',
    })
  })

  it('says "Move a little closer" when the face is small', () => {
    const { engine } = fakeEngine({ width: MIN_FACE_WIDTH_FRACTION - 0.01 })
    expect(createCalibrationSource(engine).getPositioning().hint).toBe('Move a little closer')
  })

  it('says "More light please" when the picture is dark', () => {
    const { engine } = fakeEngine({ brightness: MIN_BRIGHTNESS - 0.01 })
    expect(createCalibrationSource(engine).getPositioning().hint).toBe('More light please')
  })

  it('says the face is detected when everything is fine', () => {
    const { engine } = fakeEngine()
    const p = createCalibrationSource(engine).getPositioning()
    expect(p.hint).toBe('Face detected. Tap "Start" when you are ready.')
    expect(p.hint).toBe(computePositioningHint(false, 0.4, 0.6))
  })

  it('treats no frame yet as a lost face', () => {
    const { engine } = fakeEngine({ raw: null, width: 0 })
    expect(createCalibrationSource(engine).getPositioning().faceLost).toBe(true)
  })

  it('reads the brightness from the engine sampler', () => {
    const { engine, sampler } = fakeEngine()
    const source = createCalibrationSource(engine)
    sampler.value = 0.05
    expect(source.getPositioning().brightness).toBe(0.05)
    expect(source.getPositioning().hint).toBe('More light please')
  })
})

describe('attachPreview (R22.1, R22.3, R22.4)', () => {
  it('attaches the picture and starts measuring brightness', () => {
    const { engine, sampler } = fakeEngine()
    const target = document.createElement('video')
    createCalibrationSource(engine).attachPreview(target)
    expect(engine.attachPreview).toHaveBeenCalledWith(target)
    expect(sampler.subscribers).toBe(1)
  })

  it('detaches the picture and stops measuring when the returned function runs', () => {
    const { engine, sampler, detach } = fakeEngine()
    const stop = createCalibrationSource(engine).attachPreview(document.createElement('video'))
    stop()
    expect(detach).toHaveBeenCalledTimes(1)
    expect(sampler.subscribers).toBe(0)
  })

  it('is safe to detach twice', () => {
    const { engine, sampler, detach } = fakeEngine()
    const stop = createCalibrationSource(engine).attachPreview(document.createElement('video'))
    stop()
    stop()
    expect(detach).toHaveBeenCalledTimes(1)
    expect(sampler.subscribers).toBe(0)
  })

  it('keeps measuring while one of two previews is still attached', () => {
    const { engine, sampler } = fakeEngine()
    const source = createCalibrationSource(engine)
    const first = source.attachPreview(document.createElement('video'))
    const second = source.attachPreview(document.createElement('video'))
    first()
    expect(sampler.subscribers).toBe(1)
    second()
    expect(sampler.subscribers).toBe(0)
  })
})
