import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LoadingScreen } from './LoadingScreen.tsx'
import { ModelErrorScreen } from './ModelErrorScreen.tsx'
describe('LoadingScreen (R6.7)', () => {
  it('shows the message in a status region, and says everything loads from this site', () => {
    render(<LoadingScreen message="Waking the planchette..." />)
    expect(screen.getByRole('status').textContent).toBe('Waking the planchette...')
    expect(screen.getByText('Everything loads from this site. Nothing is downloaded from elsewhere.')).toBeTruthy()
  })
  it('draws a ring that turns with spin-ring, which the reduced motion block switches off, leaving the ring still visible', () => {
    render(<LoadingScreen message="x" />)
    const ring = document.querySelector('[data-load-ring]')
    expect(ring?.className).toContain('spin-ring')
    expect(ring?.className).toContain('load-ring')
    expect(ring?.getAttribute('aria-hidden')).toBe('true')
  })
})
describe('ModelErrorScreen (R6.8)', () => {
  it('names the problem and offers Try again and Use the mouse instead', () => {
    const onRetry = vi.fn()
    const onMouse = vi.fn()
    render(<ModelErrorScreen detail="Face tracking could not start on this device." onRetry={onRetry} onMouse={onMouse} />)
    expect(screen.getByRole('heading', { name: 'Face tracking could not start on this device' })).toBeTruthy()
    expect(screen.getByRole('alert')).toBeTruthy()
    screen.getByRole('button', { name: 'Try again' }).click()
    screen.getByRole('button', { name: 'Use the mouse instead' }).click()
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(onMouse).toHaveBeenCalledTimes(1)
  })
  it('does not say the same sentence twice when the detail repeats the heading', () => {
    render(<ModelErrorScreen detail="Face tracking could not start on this device." onRetry={vi.fn()} onMouse={vi.fn()} />)
    expect(screen.getAllByText(/Face tracking could not start on this device/)).toHaveLength(1)
  })
  it('shows a different detail under the heading', () => {
    render(<ModelErrorScreen detail="The model file is missing." onRetry={vi.fn()} onMouse={vi.fn()} />)
    expect(screen.getByText('The model file is missing.')).toBeTruthy()
  })
  it('works without a detail line', () => {
    render(<ModelErrorScreen onRetry={vi.fn()} onMouse={vi.fn()} />)
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })
})
