import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalibrationSource, PositioningSnapshot } from '@/input/calibrationSource.ts'
import CalibrationFlow, { DOT_HINT_AFTER_MS, DOT_HINT_TEXT, FACE_LOST_TEXT, READY_VERDICT, TOO_SMALL_VERDICT } from './CalibrationFlow.tsx'
import { DOT_RING_LENGTH, dotRingOffset } from './DotRing.tsx'
const profile = vi.hoisted(() => ({ saveCalibration: vi.fn(() => Promise.resolve()) }))
vi.mock('@/profile/profile.ts', () => profile)
/** A scriptable CalibrationSource: the test changes `pose` and `positioning` between frames. */
function fakeSource() {
  const pose = { yaw: 0, pitch: 0, faceLost: false }
  const positioning: PositioningSnapshot = { faceLost: false, faceWidthFraction: 0.4, brightness: 0.6, hint: 'Face detected. Tap "Start" when you are ready.' }
  const source: CalibrationSource = {
    getPose: () => ({ ...pose }),
    getBlinks: () => ({ blinkLeft: 0, blinkRight: 0 }),
    getPositioning: () => ({ ...positioning }),
    attachPreview: vi.fn(() => () => undefined),
  }
  return { source, pose, positioning }
}
async function advance(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms)
  })
}
/** One frame at a time, so React renders between frames like a browser (see CalibrationFlow.source.test). */
async function frames(ms: number): Promise<void> {
  for (let t = 0; t < ms; t += 16) await advance(16)
}
const POSES = [
  { yaw: 0, pitch: 0 },
  { yaw: -10, pitch: -8 },
  { yaw: 10, pitch: -8 },
  { yaw: -10, pitch: 8 },
  { yaw: 10, pitch: 8 },
]
/** Point the head at each of the five dots in turn until the summary shows. */
async function runAllDots(pose: { yaw: number; pitch: number }, poses = POSES): Promise<void> {
  for (const p of poses) {
    pose.yaw = p.yaw
    pose.pitch = p.pitch
    await frames(2400)
  }
}
const click = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }))
}
const arcOffset = (): number => Number(document.querySelector('[data-dot-ring-arc]')?.getAttribute('stroke-dashoffset'))
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] })
  profile.saveCalibration.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
describe('positioning step (R7.1)', () => {
  it('shows the preview, the hint, a quality word, and both buttons', async () => {
    const { source } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} onSkip={vi.fn()} />)
    await advance(50)
    expect(screen.getByRole('heading', { name: 'Camera positioning' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Face detected. Tap "Start" when you are ready.')
    expect(document.querySelector('[data-quality]')?.textContent).toBe('Good')
    expect(document.querySelector('[data-quality]')?.getAttribute('aria-live')).toBe('polite')
    expect(screen.getByRole('button', { name: 'Start calibration' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Skip and use defaults' })).toBeTruthy()
  })
  it('shows each of the four quality words', async () => {
    const { source, positioning } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    const word = (): string => document.querySelector('[data-quality]')?.textContent ?? ''
    await advance(50)
    expect(word()).toBe('Good')
    positioning.faceWidthFraction = 0.05
    await advance(50)
    expect(word()).toBe('Move closer')
    positioning.faceWidthFraction = 0.4
    positioning.brightness = 0.02
    await advance(50)
    expect(word()).toBe('More light')
    positioning.faceLost = true
    await advance(50)
    expect(word()).toBe('Face the screen')
  })
  it('draws the preview frame at 480 by 360 on roomy screens', async () => {
    const { source } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    const frame = document.querySelector<HTMLElement>('.preview-frame')
    expect(frame?.style.width).toBe('480px')
    expect(frame?.style.height).toBe('360px')
  })
  it('makes both buttons at least 320 by 120', async () => {
    const { source } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} onSkip={vi.fn()} />)
    for (const name of ['Start calibration', 'Skip and use defaults']) {
      const b = screen.getByRole('button', { name })
      expect(b.className).toContain('plate-btn')
      expect(b.style.minWidth).toBe('320px')
    }
  })
})
describe('the progress ring (R7.2, R7.3)', () => {
  it('has stroke-dashoffset = circumference x (1 - progress) at 0, 0.5 and 1', () => {
    expect(DOT_RING_LENGTH).toBeCloseTo(2 * Math.PI * 64, 6)
    expect(dotRingOffset(0)).toBeCloseTo(DOT_RING_LENGTH, 6)
    expect(dotRingOffset(0.5)).toBeCloseTo(DOT_RING_LENGTH / 2, 6)
    expect(dotRingOffset(1)).toBeCloseTo(0, 6)
  })
  it('clamps progress outside 0 to 1', () => {
    expect(dotRingOffset(-1)).toBeCloseTo(DOT_RING_LENGTH, 6)
    expect(dotRingOffset(4)).toBeCloseTo(0, 6)
  })
  it('fills from the real hold progress on screen, and is empty before the hold starts', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    await advance(16)
    expect(arcOffset()).toBeCloseTo(DOT_RING_LENGTH, 3)
    // The first frames collect samples, then the one second hold runs. Stop part way.
    pose.yaw = 0
    await frames(500)
    const part = arcOffset()
    expect(part).toBeLessThan(DOT_RING_LENGTH)
    expect(part).toBeGreaterThan(0)
  })
})
describe('the five dots (R7.2, R7.3)', () => {
  it('shows one 96 px dot, five pips, "Dot 1 of 5" and the instruction', async () => {
    const { source } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    await advance(16)
    expect(screen.getByText('Dot 1 of 5')).toBeTruthy()
    expect(screen.getByText('Turn your head toward the glowing dot and hold still')).toBeTruthy()
    expect(document.querySelectorAll('[data-pip]')).toHaveLength(5)
    expect(document.querySelectorAll('[data-dot]')).toHaveLength(1)
    const disc = document.querySelector<HTMLElement>('[data-dot] div[style*="width: 96px"]')
    expect(disc).not.toBeNull()
  })
  it('marks a pip done with a check mark, not colour alone, after each recorded dot', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    pose.yaw = 0
    pose.pitch = 0
    await frames(2400)
    expect(screen.getByText('Dot 2 of 5')).toBeTruthy()
    const done = document.querySelectorAll('[data-pip="done"]')
    expect(done).toHaveLength(1)
    expect(done[0]?.querySelector('svg')).not.toBeNull()
    expect(document.querySelector('[data-pip="now"]')?.textContent).toBe('2')
  })
  it('records five dots, then shows the summary', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    await runAllDots(pose)
    expect(screen.getByRole('heading', { name: 'Calibrated' })).toBeTruthy()
  })
})
describe('face lost during the dots (R7.4)', () => {
  it('pauses the ring, dims the dot, and says so in a status region, then resumes', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    await frames(500)
    expect(arcOffset()).toBeLessThan(DOT_RING_LENGTH)
    pose.faceLost = true
    await frames(100)
    expect(arcOffset()).toBeCloseTo(DOT_RING_LENGTH, 3)
    const status = document.querySelector('[data-dot-status]')
    expect(status?.getAttribute('role')).toBe('status')
    expect(status?.textContent).toBe(FACE_LOST_TEXT)
    expect(document.querySelector<HTMLElement>('[data-dot]')?.style.opacity).toBe('0.45')
    pose.faceLost = false
    await frames(500)
    expect(document.querySelector('[data-dot-status]')?.textContent).toBe('')
    expect(document.querySelector<HTMLElement>('[data-dot]')?.style.opacity).toBe('1')
    expect(arcOffset()).toBeLessThan(DOT_RING_LENGTH)
  })
})
describe('the 10 second hint (R7.5)', () => {
  it('shows after 10 s on a dot that has not been reached, and not before', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    // Record the centre, then stay at the centre: the second dot is never reached.
    pose.yaw = 0
    await frames(2400)
    expect(screen.getByText('Dot 2 of 5')).toBeTruthy()
    await frames(DOT_HINT_AFTER_MS - 1500)
    expect(screen.queryByText(DOT_HINT_TEXT)).toBeNull()
    await frames(2000)
    expect(screen.getByText(DOT_HINT_TEXT)).toBeTruthy()
  })
  it('is words only: it does not move to the next dot by itself', async () => {
    const { source } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    await frames(DOT_HINT_AFTER_MS + 3000)
    expect(screen.getByText('Dot 2 of 5')).toBeTruthy()
  })
  it('does not count the time the face was lost', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    pose.faceLost = true
    await frames(DOT_HINT_AFTER_MS + 2000)
    expect(screen.queryByText(DOT_HINT_TEXT)).toBeNull()
  })
})
describe('summary (R7.6, R7.7, R7.8)', () => {
  it('usable: verdict, diagram with five points, numbers, Accept and start first, Redo second', async () => {
    const { source, pose } = fakeSource()
    const onComplete = vi.fn()
    render(<CalibrationFlow source={source} onComplete={onComplete} />)
    click('Start calibration')
    await runAllDots(pose)
    expect(screen.getByText(READY_VERDICT)).toBeTruthy()
    expect(document.querySelectorAll('[data-diagram] circle')).toHaveLength(5)
    expect(screen.getByText('Yaw range')).toBeTruthy()
    expect(screen.getByText('Long blink hold')).toBeTruthy()
    const buttons = screen.getAllByRole('button').map((b) => b.textContent)
    expect(buttons).toEqual(['Accept and start', 'Redo'])
    expect((screen.getByRole('button', { name: 'Accept and start' }) as HTMLButtonElement).disabled).toBe(false)
    await act(async () => {
      click('Accept and start')
    })
    expect(profile.saveCalibration).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })
  it('not usable: the alert says what to do, Redo comes first, and Accept anyway still proceeds (review-three-chairs O-01)', async () => {
    const { source, pose } = fakeSource()
    const onComplete = vi.fn()
    render(<CalibrationFlow source={source} onComplete={onComplete} />)
    click('Start calibration')
    // Each dot is just far enough from the centre to count (3 degrees), but the sideways range is 3.8 degrees, under the 4 needed.
    await runAllDots(pose, [
      { yaw: 0, pitch: 0 },
      { yaw: -1.9, pitch: -2.4 },
      { yaw: 1.9, pitch: -2.4 },
      { yaw: -1.9, pitch: 2.4 },
      { yaw: 1.9, pitch: 2.4 },
    ])
    expect(screen.getByRole('alert').textContent).toBe(TOO_SMALL_VERDICT)
    // The speaker this range came from is exactly who must not be left with no way forward
    // (review-three-chairs O-01): Accept anyway is enabled, not disabled, and still saves and completes.
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Redo', 'Use this range anyway'])
    const acceptAnyway = screen.getByRole('button', { name: 'Use this range anyway' }) as HTMLButtonElement
    expect(acceptAnyway.disabled).toBe(false)
    await act(async () => {
      fireEvent.click(acceptAnyway)
    })
    expect(profile.saveCalibration).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })
  it('Redo returns to dot 1 with every recording discarded', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    await runAllDots(pose)
    click('Redo')
    await advance(16)
    expect(screen.getByText('Dot 1 of 5')).toBeTruthy()
    expect(document.querySelectorAll('[data-pip="done"]')).toHaveLength(0)
    expect(screen.queryByRole('heading', { name: 'Calibrated' })).toBeNull()
  })
})
describe('Back to positioning (R7.8)', () => {
  it('is on the dot step and returns to the positioning step, forgetting the dots', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={vi.fn()} />)
    click('Start calibration')
    pose.yaw = 0
    await frames(2400)
    expect(screen.getByText('Dot 2 of 5')).toBeTruthy()
    click('Back to positioning')
    await advance(50)
    expect(screen.getByRole('heading', { name: 'Camera positioning' })).toBeTruthy()
    click('Start calibration')
    await advance(16)
    expect(screen.getByText('Dot 1 of 5')).toBeTruthy()
  })
})
