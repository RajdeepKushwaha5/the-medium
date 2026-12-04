import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CameraResult } from '@/input/camera.ts'
import { fakeEngine, resetFakeEngine, setEngineSnapshot } from '@/test/fakeEngine.ts'
import App from './App.tsx'
vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)
const camera = vi.hoisted(() => ({ requestCamera: vi.fn<() => Promise<CameraResult>>() }))
vi.mock('@/input/camera.ts', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/input/camera.ts')>()), requestCamera: camera.requestCamera }))
const profile = vi.hoisted(() => ({ loadCalibration: vi.fn(() => Promise.resolve(null as unknown)), saveCalibration: vi.fn(() => Promise.resolve()) }))
vi.mock('@/profile/profile.ts', () => profile)
const fullscreen = vi.hoisted(() => ({ requestFullscreen: vi.fn(() => Promise.resolve(false)) }))
vi.mock('./fullscreen.ts', async (importOriginal) => ({ ...(await importOriginal<typeof import('./fullscreen.ts')>()), requestFullscreen: fullscreen.requestFullscreen }))
// The landing page is tested on its own (Landing.test.tsx). Here it is its one Start button, so the flow is what is under test.
vi.mock('./Landing.tsx', () => ({
  Landing: ({ onStart }: { onStart: () => void }) => (
    <main>
      <button type="button" onClick={onStart}>
        Start
      </button>
    </main>
  ),
}))
// The real calibration source reads the engine's camera frames. Here it is a still, good looking picture.
vi.mock('@/input/calibrationSource.ts', () => ({
  createCalibrationSource: () => ({
    getPose: () => ({ yaw: 0, pitch: 0, faceLost: false }),
    getBlinks: () => ({ blinkLeft: 0, blinkRight: 0 }),
    getPositioning: () => ({ faceLost: false, faceWidthFraction: 0.4, brightness: 0.6, hint: 'Face detected.' }),
    attachPreview: () => () => undefined,
  }),
}))
const stream = { id: 'fake' } as unknown as MediaStream
const SAVED = { pointer: {}, neutralYaw: 0, neutralPitch: 0 }
function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true })
  act(() => {
    window.dispatchEvent(new Event('resize'))
  })
}
const startWithCamera = (): void => {
  fireEvent.click(screen.getAllByRole('button', { name: /^Start$/ })[0] as HTMLElement)
}
const screenName = (): string | null => document.querySelector('[data-screen]')?.getAttribute('data-screen') ?? null
beforeEach(() => {
  resetFakeEngine()
  setEngineSnapshot({ source: null, status: 'idle', error: null })
  camera.requestCamera.mockReset()
  camera.requestCamera.mockResolvedValue({ ok: true, stream })
  profile.loadCalibration.mockReset()
  profile.loadCalibration.mockResolvedValue(null)
  fullscreen.requestFullscreen.mockClear()
  setViewport(1366, 768)
})
afterEach(() => {
  setViewport(1366, 768)
})
describe('the screen flow (task 22)', () => {
  it('starts on the landing page', () => {
    render(<App />)
    expect(screen.getAllByRole('button', { name: /^Start$/ }).length).toBeGreaterThan(0)
  })
  it('goes from landing to the camera screen, and asks for full screen as it does (R4.5, R5.3)', () => {
    render(<App />)
    startWithCamera()
    expect(screenName()).toBe('camera')
    expect(fullscreen.requestFullscreen).toHaveBeenCalledTimes(1)
  })
  it('Back on the camera screen returns to the landing page', () => {
    render(<App />)
    startWithCamera()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getAllByRole('button', { name: /^Start$/ }).length).toBeGreaterThan(0)
  })
  it('camera granted goes to loading, and with no saved calibration to calibration', async () => {
    render(<App />)
    startWithCamera()
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    await waitFor(() => expect(screenName()).toBe('loading'))
    expect(fakeEngine.startCamera).toHaveBeenCalledWith(stream)
    expect(screen.getByRole('status').textContent).toContain('Waking the planchette')
    act(() => setEngineSnapshot({ source: 'camera', status: 'running' }))
    await waitFor(() => expect(screenName()).toBe('calibration'))
    expect(fakeEngine.setCalibration).not.toHaveBeenCalled()
  })
  it('with a saved calibration, goes straight to the board and gives it to the engine', async () => {
    profile.loadCalibration.mockResolvedValue(SAVED)
    render(<App />)
    startWithCamera()
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    await waitFor(() => expect(screenName()).toBe('loading'))
    act(() => setEngineSnapshot({ source: 'camera', status: 'running' }))
    await waitFor(() => expect(document.querySelector('[data-strip]')).not.toBeNull())
    expect(fakeEngine.setCalibration).toHaveBeenCalledWith(SAVED)
  })
  it('shows the model error with both buttons when face tracking fails', async () => {
    render(<App />)
    startWithCamera()
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    await waitFor(() => expect(screenName()).toBe('loading'))
    act(() => setEngineSnapshot({ source: 'camera', status: 'error', error: 'Face tracking could not start on this device.' }))
    await waitFor(() => expect(screenName()).toBe('model-error'))
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Use the mouse instead' })).toBeTruthy()
  })
  it('Try again after a model error asks the camera at once, with no intro', async () => {
    render(<App />)
    startWithCamera()
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    await waitFor(() => expect(screenName()).toBe('loading'))
    act(() => setEngineSnapshot({ source: 'camera', status: 'error', error: 'x' }))
    await waitFor(() => expect(screenName()).toBe('model-error'))
    camera.requestCamera.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(fakeEngine.stop).toHaveBeenCalled()
    await waitFor(() => expect(camera.requestCamera).toHaveBeenCalledTimes(1))
  })
  it('the mouse path from the camera screen reaches the board', () => {
    render(<App />)
    startWithCamera()
    fireEvent.click(screen.getByRole('button', { name: 'Use the mouse instead' }))
    expect(fakeEngine.startMouse).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-strip]')).not.toBeNull()
  })
  it('the mouse path from the landing page reaches the board, through the camera screen (R5.3)', () => {
    render(<App />)
    startWithCamera()
    fireEvent.click(screen.getByRole('button', { name: 'Use the mouse instead' }))
    expect(fakeEngine.startMouse).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-strip]')).not.toBeNull()
  })
  it('shows Make this window larger on a window below the minimum, on every screen but the landing page', () => {
    render(<App />)
    startWithCamera()
    setViewport(900, 600)
    expect(screen.getByRole('heading', { name: 'Make this window larger' })).toBeTruthy()
    expect(screenName()).toBeNull()
    setViewport(1366, 768)
    expect(screenName()).toBe('camera')
  })
  it('leaves the landing page alone on a small window', () => {
    setViewport(900, 600)
    render(<App />)
    expect(screen.queryByRole('heading', { name: 'Make this window larger' })).toBeNull()
  })
})
