import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetFakeEngine, setEngineSnapshot } from '@/test/fakeEngine.ts'
import { CAMERA_STOPPED_TEXT, FACE_LOST_BODY, FACE_LOST_TITLE, FaceLostBanner } from './FaceLostBanner.tsx'

vi.mock('@/input/inputEngine.ts', async () => (await import('@/test/fakeEngine.ts')).engineModule)
vi.mock('@/input/useEngine.ts', async () => (await import('@/test/fakeEngine.ts')).useEngineModule)

beforeEach(() => resetFakeEngine())

describe('FaceLostBanner (R15.1, R18.5)', () => {
  it('is not shown while the face is seen', () => {
    setEngineSnapshot({ source: 'camera', faceWarning: false })
    render(<FaceLostBanner />)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('appears when the warning is on, with the two sentences', () => {
    setEngineSnapshot({ source: 'camera', faceWarning: true })
    render(<FaceLostBanner />)
    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.getByText("I can't see your face.")).toBeTruthy()
    expect(screen.getByText('The pointer is paused. Nothing will be chosen.')).toBeTruthy()
    expect(FACE_LOST_TITLE).toBe("I can't see your face.")
    expect(FACE_LOST_BODY).toBe('The pointer is paused. Nothing will be chosen.')
  })

  it('appears and goes as the warning changes', () => {
    setEngineSnapshot({ source: 'camera', faceWarning: false })
    render(<FaceLostBanner />)
    expect(screen.queryByRole('status')).toBeNull()
    act(() => setEngineSnapshot({ faceWarning: true }))
    expect(screen.getByRole('status')).toBeTruthy()
    act(() => setEngineSnapshot({ faceWarning: false }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('is not shown for the mouse, which has no face to lose', () => {
    setEngineSnapshot({ source: 'mouse', faceWarning: true })
    render(<FaceLostBanner />)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('adds the camera stopped line when tracking fails while the board is open', () => {
    setEngineSnapshot({ source: 'camera', status: 'error', faceWarning: false })
    render(<FaceLostBanner />)
    expect(screen.getByText(CAMERA_STOPPED_TEXT)).toBeTruthy()
    expect(CAMERA_STOPPED_TEXT).toBe('The camera stopped. Check that it is connected.')
    expect(screen.getByText(FACE_LOST_BODY)).toBeTruthy()
  })

  it('does not show the camera line for an ordinary lost face', () => {
    setEngineSnapshot({ source: 'camera', status: 'running', faceWarning: true })
    render(<FaceLostBanner />)
    expect(screen.queryByText(CAMERA_STOPPED_TEXT)).toBeNull()
  })

  it('is a wood-950 panel with an ember border, the partner size, and a pause icon', () => {
    setEngineSnapshot({ source: 'camera', faceWarning: true })
    render(<FaceLostBanner />)
    const panel = screen.getByRole('status').firstElementChild as HTMLElement
    expect(panel.className).toContain('bg-wood-950')
    expect(panel.className).toContain('border-ember')
    expect(screen.getByText("I can't see your face.").className).toContain('t-partner')
    expect(panel.querySelector('svg[data-icon="pause"]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('never takes pointer events, so it cannot block a tile', () => {
    setEngineSnapshot({ source: 'camera', faceWarning: true })
    render(<FaceLostBanner />)
    expect(screen.getByRole('status').className).toContain('pointer-events-none')
  })
})
