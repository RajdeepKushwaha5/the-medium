import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CameraErrorKind, CameraResult } from '@/input/camera.ts'
import CameraPermission, { ERROR_COPY } from './CameraPermission.tsx'
const CHROME = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; rv:127.0) Gecko/20100101 Firefox/127.0'
const fail = (kind: CameraErrorKind): CameraResult => ({ ok: false, error: { kind, cause: null } })
const stream = { id: 'fake' } as unknown as MediaStream
function setup(results: CameraResult[] | 'pending', extra: { userAgent?: string; autoRequest?: boolean } = {}) {
  const queue = results === 'pending' ? [] : [...results]
  const request = vi.fn(() => (results === 'pending' ? new Promise<CameraResult>(() => undefined) : Promise.resolve(queue.shift() ?? fail('Unknown'))))
  const handlers = { onGranted: vi.fn(), onMouse: vi.fn(), onBack: vi.fn() }
  render(<CameraPermission {...handlers} request={request} userAgent={extra.userAgent ?? CHROME} autoRequest={extra.autoRequest} />)
  return { request, ...handlers }
}
const names = (): string[] => screen.getAllByRole('button').map((b) => b.textContent ?? '')
describe('CameraPermission intro (R6.1)', () => {
  it('explains the camera before the browser asks, and says nothing is uploaded', () => {
    setup([])
    expect(screen.getByRole('heading', { level: 1, name: 'The Medium needs your camera' })).toBeTruthy()
    expect(screen.getByText(/No video is recorded or sent/)).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('offers Allow camera, Use the mouse instead and Back, in that order', () => {
    setup([])
    expect(names()).toEqual(['Allow camera', 'Use the mouse instead', 'Back'])
  })
  it('marks every button as a plate at least 120 px tall (the class carries the size)', () => {
    setup([])
    for (const b of screen.getAllByRole('button')) expect(b.className).toContain('plate-btn')
  })
  it('does not ask the browser until Allow camera is chosen', () => {
    const { request } = setup([])
    expect(request).not.toHaveBeenCalled()
  })
})
describe('CameraPermission asking (R6.3)', () => {
  it('shows a status line and turns every button off while the prompt is open', async () => {
    setup('pending')
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('Asking your browser...')
    expect(status.textContent).toContain('Choose Allow')
    for (const b of screen.getAllByRole('button')) expect((b as HTMLButtonElement).disabled).toBe(true)
  })
})
describe('CameraPermission failures (R6.4 to R6.6)', () => {
  const kinds: CameraErrorKind[] = ['PermissionDenied', 'NoCameraFound', 'CameraInUse', 'Unknown']
  for (const kind of kinds) {
    it(`shows its own heading and an alert for ${kind}`, async () => {
      setup([fail(kind)])
      fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
      const alert = await screen.findByRole('alert')
      expect(alert.querySelector('h2')?.textContent).toBe(ERROR_COPY[kind].heading)
      expect(alert.textContent).toContain(ERROR_COPY[kind].cause)
      expect(names()).toContain('Try again')
      expect(names()).toContain('Use the mouse instead')
      expect(names()).toContain('Back')
    })
  }
  it('uses four different headings', () => {
    const headings = kinds.map((k) => ERROR_COPY[k].heading)
    expect(new Set(headings).size).toBe(4)
  })
  it('lists the steps for the browser when blocked, and only then', async () => {
    setup([fail('PermissionDenied')], { userAgent: FIREFOX })
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    const alert = await screen.findByRole('alert')
    expect(alert.querySelectorAll('ol li').length).toBeGreaterThanOrEqual(3)
    expect(alert.textContent).toContain('Firefox')
    expect(alert.textContent).toContain('left of the address bar')
  })
  it('gives Chrome steps for Chrome', async () => {
    setup([fail('PermissionDenied')])
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    expect((await screen.findByRole('alert')).textContent).toContain('right of the address bar')
  })
  it('shows no steps for the other failures', async () => {
    setup([fail('CameraInUse')])
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    expect((await screen.findByRole('alert')).querySelector('ol')).toBeNull()
  })
  it('puts Use the mouse instead first when there is no camera (R6.5)', async () => {
    setup([fail('NoCameraFound')])
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    await screen.findByRole('alert')
    expect(names()).toEqual(['Use the mouse instead', 'Try again', 'Back'])
  })
  it('retries by asking again, without a reload, and hands over the stream on success', async () => {
    const { request, onGranted } = setup([fail('PermissionDenied'), { ok: true, stream }])
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(onGranted).toHaveBeenCalledWith(stream))
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('keeps Use the mouse instead and Back working in every state', async () => {
    const { onMouse, onBack } = setup([fail('Unknown')])
    fireEvent.click(screen.getByRole('button', { name: 'Use the mouse instead' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    fireEvent.click(screen.getByRole('button', { name: 'Allow camera' }))
    await screen.findByRole('alert')
    fireEvent.click(screen.getByRole('button', { name: 'Use the mouse instead' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onMouse).toHaveBeenCalledTimes(2)
    expect(onBack).toHaveBeenCalledTimes(2)
  })
})
describe('CameraPermission autoRequest', () => {
  it('asks at once, with no intro, when told to', async () => {
    const { request, onGranted } = setup([{ ok: true, stream }], { autoRequest: true })
    await waitFor(() => expect(onGranted).toHaveBeenCalledWith(stream))
    expect(request).toHaveBeenCalledTimes(1)
  })
})
