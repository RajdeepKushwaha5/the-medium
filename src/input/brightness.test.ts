import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BrightnessSampler, measureBrightness, SAMPLE_INTERVAL_MS } from './brightness.ts'

function rgba(count: number, r: number, g: number, b: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(count * 4)
  for (let i = 0; i < count; i += 1) {
    out[i * 4] = r
    out[i * 4 + 1] = g
    out[i * 4 + 2] = b
    out[i * 4 + 3] = 255
  }
  return out
}

describe('measureBrightness (R22.2)', () => {
  it('is 0 for black and 1 for white', () => {
    expect(measureBrightness(rgba(768, 0, 0, 0))).toBe(0)
    expect(measureBrightness(rgba(768, 255, 255, 255))).toBeCloseTo(1, 10)
  })

  it('is about one half for mid grey', () => {
    expect(measureBrightness(rgba(768, 128, 128, 128))).toBeCloseTo(128 / 255, 6)
  })

  it('averages a half black and half white picture to one half', () => {
    const pixels = new Uint8ClampedArray([...rgba(384, 0, 0, 0), ...rgba(384, 255, 255, 255)])
    expect(measureBrightness(pixels)).toBeCloseTo(0.5, 6)
  })

  it('weights the colours with Rec.601 luma', () => {
    expect(measureBrightness(rgba(10, 255, 0, 0))).toBeCloseTo(0.299, 6)
    expect(measureBrightness(rgba(10, 0, 255, 0))).toBeCloseTo(0.587, 6)
    expect(measureBrightness(rgba(10, 0, 0, 255))).toBeCloseTo(0.114, 6)
  })

  it('ignores the alpha channel', () => {
    const pixels = rgba(10, 255, 255, 255)
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = 0
    expect(measureBrightness(pixels)).toBeCloseTo(1, 10)
  })

  it('treats an empty buffer as bright enough', () => {
    expect(measureBrightness(new Uint8ClampedArray(0))).toBe(1)
  })
})

describe('BrightnessSampler (R22.2, R22.4)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function setup(readyState = 4, white = false) {
    const video = { readyState } as HTMLVideoElement
    const draw = vi.fn(() => rgba(768, white ? 255 : 0, white ? 255 : 0, white ? 255 : 0))
    const sampler = new BrightnessSampler(() => video, draw)
    return { sampler, draw, video }
  }

  it('does nothing until somebody subscribes', () => {
    const { sampler, draw } = setup()
    vi.advanceTimersByTime(5000)
    expect(draw).not.toHaveBeenCalled()
    expect(sampler.running).toBe(false)
    expect(sampler.value).toBe(1)
  })

  it('samples at once when the first subscriber arrives, then four times a second at most', () => {
    const { sampler, draw } = setup()
    sampler.subscribe(() => undefined)
    expect(sampler.running).toBe(true)
    expect(draw).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(999)
    expect(draw).toHaveBeenCalledTimes(4)
    vi.advanceTimersByTime(1000)
    expect(draw).toHaveBeenCalledTimes(8)
    expect(SAMPLE_INTERVAL_MS).toBe(250)
  })

  it('does not speed up when a second subscriber joins', () => {
    const { sampler, draw } = setup()
    sampler.subscribe(() => undefined)
    sampler.subscribe(() => undefined)
    vi.advanceTimersByTime(999)
    expect(draw).toHaveBeenCalledTimes(4)
  })

  it('keeps running until the last subscriber leaves, then stops', () => {
    const { sampler, draw } = setup()
    const a = sampler.subscribe(() => undefined)
    const b = sampler.subscribe(() => undefined)
    a()
    expect(sampler.running).toBe(true)
    vi.advanceTimersByTime(500)
    const callsBefore = draw.mock.calls.length
    expect(callsBefore).toBeGreaterThan(1)
    b()
    expect(sampler.running).toBe(false)
    vi.advanceTimersByTime(5000)
    expect(draw).toHaveBeenCalledTimes(callsBefore)
  })

  it('can start again after stopping', () => {
    const { sampler, draw } = setup()
    sampler.subscribe(() => undefined)()
    expect(draw).toHaveBeenCalledTimes(1)
    sampler.subscribe(() => undefined)
    expect(draw).toHaveBeenCalledTimes(2)
    expect(sampler.running).toBe(true)
  })

  it('reports the measured value to subscribers and keeps it', () => {
    const { sampler } = setup(4, true)
    const seen: number[] = []
    sampler.subscribe((v) => seen.push(v))
    expect(seen[0]).toBeCloseTo(1, 6)
    const dark = setup(4, false)
    dark.sampler.subscribe(() => undefined)
    expect(dark.sampler.value).toBe(0)
  })

  it('keeps the last value of 1 until the video has a frame', () => {
    const { sampler, draw } = setup(1)
    sampler.subscribe(() => undefined)
    vi.advanceTimersByTime(1000)
    expect(draw).not.toHaveBeenCalled()
    expect(sampler.value).toBe(1)
  })

  it('does nothing while there is no video', () => {
    const draw = vi.fn(() => rgba(4, 0, 0, 0))
    const sampler = new BrightnessSampler(() => null, draw)
    sampler.subscribe(() => undefined)
    vi.advanceTimersByTime(1000)
    expect(draw).not.toHaveBeenCalled()
  })

  it('treats a browser refusal (no pixels) as bright enough', () => {
    const video = { readyState: 4 } as HTMLVideoElement
    const sampler = new BrightnessSampler(() => video, () => null)
    sampler.subscribe(() => undefined)
    expect(sampler.value).toBe(1)
  })
})
