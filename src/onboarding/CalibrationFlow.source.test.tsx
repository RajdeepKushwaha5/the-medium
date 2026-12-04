import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalibrationSource } from '@/input/calibrationSource.ts'
import CalibrationFlow from './CalibrationFlow.tsx'

const profile = vi.hoisted(() => ({ saveCalibration: vi.fn(() => Promise.resolve()) }))
vi.mock('@/profile/profile.ts', () => profile)

/**
 * Calibration must behave as before for the user (R22). These tests drive the screen through its
 * new source and check that the screen only talks to that source: no canvas, no camera element.
 */
function fakeSource() {
  const pose = { yaw: 0, pitch: 0, faceLost: false }
  const detach = vi.fn()
  const source: CalibrationSource = {
    getPose: () => ({ ...pose }),
    getBlinks: () => ({ blinkLeft: 0, blinkRight: 0 }),
    getPositioning: () => ({ faceLost: false, faceWidthFraction: 0.4, brightness: 0.6, hint: 'Face detected. Tap "Start" when you are ready.' }),
    attachPreview: vi.fn(() => detach),
  }
  return { source, pose, detach }
}

async function advance(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms)
  })
}

/**
 * Advances one frame at a time and lets React render between frames, like a browser does.
 * One big advance would batch every state change into a single render and the screen would
 * keep running its previous frame's closure.
 */
async function advanceFrames(ms: number): Promise<void> {
  for (let t = 0; t < ms; t += 16) await advance(16)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] })
  profile.saveCalibration.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('CalibrationFlow positioning step uses the source', () => {
  it('shows the hint from the source and attaches the preview to its video element', async () => {
    const { source } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={() => undefined} />)
    await advance(50)
    expect(screen.getByRole('status').textContent).toBe('Face detected. Tap "Start" when you are ready.')
    const video = document.querySelector('video')
    expect(video).not.toBeNull()
    expect(source.attachPreview).toHaveBeenCalledWith(video)
  })

  it('detaches the preview when the positioning step ends', async () => {
    const { source, detach } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={() => undefined} />)
    await advance(50)
    expect(detach).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Start calibration' }))
    await advance(50)
    expect(detach).toHaveBeenCalledTimes(1)
    expect(document.querySelector('video')).toBeNull()
  })

  it('detaches the preview when the screen is closed', async () => {
    const { source, detach } = fakeSource()
    const { unmount } = render(<CalibrationFlow source={source} onComplete={() => undefined} />)
    await advance(50)
    unmount()
    expect(detach).toHaveBeenCalledTimes(1)
  })

  it('shows each hint the source gives', async () => {
    const { source } = fakeSource()
    source.getPositioning = () => ({ faceLost: false, faceWidthFraction: 0.1, brightness: 0.6, hint: 'Move a little closer' })
    render(<CalibrationFlow source={source} onComplete={() => undefined} />)
    await advance(50)
    expect(screen.getByRole('status').textContent).toBe('Move a little closer')
  })

  it('still offers Skip and calls onSkip', async () => {
    const { source } = fakeSource()
    const onSkip = vi.fn()
    render(<CalibrationFlow source={source} onComplete={() => undefined} onSkip={onSkip} />)
    fireEvent.click(screen.getByRole('button', { name: /Skip/ }))
    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it('never creates a canvas or reads camera pixels itself', async () => {
    const create = vi.spyOn(document, 'createElement')
    const { source } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={() => undefined} />)
    await advance(500)
    expect(create.mock.calls.filter(([tag]) => tag === 'canvas')).toHaveLength(0)
  })
})

describe('CalibrationFlow five dot run is unchanged (copy follows design.md section 5.10)', () => {
  const POSES = [
    { yaw: 0, pitch: 0 }, // centre
    { yaw: -10, pitch: -8 }, // top left
    { yaw: 10, pitch: -8 }, // top right
    { yaw: -10, pitch: 8 }, // bottom left
    { yaw: 10, pitch: 8 }, // bottom right
  ]

  it('records five stable dots, then shows the summary, then Accept saves and completes', async () => {
    const { source, pose } = fakeSource()
    const onComplete = vi.fn()
    render(<CalibrationFlow source={source} onComplete={onComplete} />)
    await advance(50)
    fireEvent.click(screen.getByRole('button', { name: 'Start calibration' }))
    for (const p of POSES) {
      pose.yaw = p.yaw
      pose.pitch = p.pitch
      // The screen looks at the last second of samples, so a new pose needs about a second to settle,
      // then one second of hold. The leftover time at the end of a dot is shorter than a hold.
      await advanceFrames(2400)
    }
    expect(screen.getByRole('heading', { name: 'Calibrated' })).toBeTruthy()
    expect(screen.getByText(/-10\.0° to 10\.0°/)).toBeTruthy()
    expect(screen.getByText(/-8\.0° to 8\.0°/)).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Accept and start' }))
    })
    expect(profile.saveCalibration).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('waits while the face is lost and does not record', async () => {
    const { source, pose } = fakeSource()
    render(<CalibrationFlow source={source} onComplete={() => undefined} />)
    await advance(50)
    fireEvent.click(screen.getByRole('button', { name: 'Start calibration' }))
    pose.faceLost = true
    await advanceFrames(3000)
    expect(screen.queryByRole('heading', { name: 'Calibrated' })).toBeNull()
    expect(screen.getByText('Dot 1 of 5')).toBeTruthy()
  })
})
