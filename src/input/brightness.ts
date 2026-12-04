/**
 * brightness.ts
 * How bright the camera picture is, for the calibration positioning hint ("More light please").
 * This is the only place outside the face tracker that reads camera pixels, and it stays inside
 * src/input (board-ui R22). The pixels never leave this file: only a number from 0 to 1 does.
 */

/** Sample size. A tiny picture is plenty for a mean brightness. */
export const SAMPLE_WIDTH = 32
export const SAMPLE_HEIGHT = 24
/** At most four samples a second (R22.2). */
export const SAMPLE_INTERVAL_MS = 250
/** A frame is ready to draw from this readyState (HAVE_CURRENT_DATA). */
const VIDEO_READY = 2

/** Mean brightness, 0 (black) to 1 (white), of an RGBA buffer. Rec.601 luma. */
export function measureBrightness(pixels: Uint8ClampedArray): number {
  const count = Math.floor(pixels.length / 4)
  if (count === 0) return 1
  let sum = 0
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    sum += ((pixels[i] ?? 0) * 299 + (pixels[i + 1] ?? 0) * 587 + (pixels[i + 2] ?? 0) * 114) / 1000
  }
  return sum / count / 255
}

/** What the sampler needs from a video: something to draw and its readiness. */
export interface SampleSource {
  readyState: number
}

type Draw = (video: HTMLVideoElement) => Uint8ClampedArray | null

/** Draws the video at 32 x 24 and returns its RGBA pixels, or null when the browser refuses. */
function drawSample(video: HTMLVideoElement): Uint8ClampedArray | null {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = SAMPLE_WIDTH
    canvas.height = SAMPLE_HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(video, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
    return ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT).data
  } catch {
    // A canvas can throw in some security contexts. Treat the picture as bright enough.
    return null
  }
}

/**
 * Samples the video while somebody is subscribed, and not otherwise. The first subscriber starts
 * the timer and the last one to leave stops it (R22.2, R22.4).
 */
export class BrightnessSampler {
  private current = 1
  private readonly listeners = new Set<(value: number) => void>()
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly getVideo: () => HTMLVideoElement | null,
    private readonly draw: Draw = drawSample,
    private readonly intervalMs: number = SAMPLE_INTERVAL_MS,
  ) {}

  /** The latest sample. 1 until the first frame is ready. */
  get value(): number {
    return this.current
  }

  get running(): boolean {
    return this.timer !== null
  }

  subscribe(fn: (value: number) => void): () => void {
    this.listeners.add(fn)
    if (this.timer === null) {
      this.sample()
      this.timer = setInterval(() => this.sample(), this.intervalMs)
    }
    return () => {
      this.listeners.delete(fn)
      if (this.listeners.size === 0 && this.timer !== null) {
        clearInterval(this.timer)
        this.timer = null
      }
    }
  }

  private sample(): void {
    const video = this.getVideo()
    if (!video || video.readyState < VIDEO_READY) return
    const pixels = this.draw(video)
    this.current = pixels ? measureBrightness(pixels) : 1
    for (const fn of this.listeners) fn(this.current)
  }
}
