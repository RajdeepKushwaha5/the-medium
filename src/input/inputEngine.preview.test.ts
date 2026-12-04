import { describe, expect, it, vi } from 'vitest'
import { InputEngine } from './inputEngine.ts'

/** A stand in for the video element: only what the preview touches. */
function fakeVideo(): HTMLVideoElement & { srcObject: MediaStream | null } {
  return { srcObject: null, play: vi.fn(() => Promise.resolve()) } as unknown as HTMLVideoElement & { srcObject: MediaStream | null }
}

function fakeStream(): MediaStream {
  return { getTracks: () => [{ stop: vi.fn() }] } as unknown as MediaStream
}

/** The engine keeps its stream private. A test gives it one the way startCamera does. */
function withStream(stream: MediaStream | null): InputEngine {
  const engine = new InputEngine()
  ;(engine as unknown as { stream: MediaStream | null }).stream = stream
  return engine
}

describe('InputEngine.attachPreview (R22.1, R22.3, R22.4)', () => {
  it('sets the live stream on the element and plays it', () => {
    const stream = fakeStream()
    const engine = withStream(stream)
    const target = fakeVideo()
    engine.attachPreview(target)
    expect(target.srcObject).toBe(stream)
    expect(target.play).toHaveBeenCalledTimes(1)
  })

  it('clears the element when the returned function runs', () => {
    const engine = withStream(fakeStream())
    const target = fakeVideo()
    const detach = engine.attachPreview(target)
    detach()
    expect(target.srcObject).toBeNull()
  })

  it('does not clear an element that has been given a different stream since', () => {
    const engine = withStream(fakeStream())
    const target = fakeVideo()
    const detach = engine.attachPreview(target)
    const other = fakeStream()
    target.srcObject = other
    detach()
    expect(target.srcObject).toBe(other)
  })

  it('keeps the stream for the other element when two are attached and one detaches', () => {
    const stream = fakeStream()
    const engine = withStream(stream)
    const first = fakeVideo()
    const second = fakeVideo()
    const detachFirst = engine.attachPreview(first)
    engine.attachPreview(second)
    detachFirst()
    expect(first.srcObject).toBeNull()
    expect(second.srcObject).toBe(stream)
    for (const track of stream.getTracks()) expect(track.stop).not.toHaveBeenCalled()
  })

  it('does nothing without a camera stream', () => {
    const engine = withStream(null)
    const target = fakeVideo()
    const detach = engine.attachPreview(target)
    expect(target.srcObject).toBeNull()
    expect(target.play).not.toHaveBeenCalled()
    expect(() => detach()).not.toThrow()
  })

  it('survives a play() that is refused or missing', () => {
    const engine = withStream(fakeStream())
    const refused = { srcObject: null, play: () => Promise.reject(new Error('blocked')) } as unknown as HTMLVideoElement
    expect(() => engine.attachPreview(refused)).not.toThrow()
    const missing = { srcObject: null } as unknown as HTMLVideoElement
    expect(() => engine.attachPreview(missing)).not.toThrow()
  })
})

describe('InputEngine keeps the video element private (R22.2)', () => {
  it('has no getVideoElement', () => {
    const engine = new InputEngine() as unknown as Record<string, unknown>
    expect('getVideoElement' in engine).toBe(false)
  })

  it('does not sample brightness until somebody subscribes', () => {
    const engine = new InputEngine()
    expect(engine.brightness.running).toBe(false)
    const stop = engine.brightness.subscribe(() => undefined)
    expect(engine.brightness.running).toBe(true)
    stop()
    expect(engine.brightness.running).toBe(false)
  })
})
