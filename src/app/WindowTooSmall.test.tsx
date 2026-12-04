import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { WindowTooSmall } from './WindowTooSmall.tsx'

function setSupport(enabled: boolean): void {
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: enabled })
}

afterEach(() => {
  delete (document as unknown as Record<string, unknown>)['fullscreenEnabled']
})

describe('WindowTooSmall (R4.4, R18.2)', () => {
  it('shows the message, the minimum size, and no board', () => {
    setSupport(true)
    render(<WindowTooSmall />)
    expect(screen.getByRole('heading', { level: 1, name: 'Make this window larger' })).toBeTruthy()
    expect(screen.getByText(/at least 1024 by 720/)).toBeTruthy()
    expect(screen.getByText(/Press F11 or choose Full screen/)).toBeTruthy()
    expect(document.querySelector('[data-tile-id]')).toBeNull()
  })

  it('has one Full screen button that is at least 320 by 120', () => {
    setSupport(true)
    render(<WindowTooSmall />)
    const button = screen.getByRole('button', { name: 'Full screen' })
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(button.className).toContain('min-h-[120px]')
    expect(button.className).toContain('min-w-[320px]')
  })

  it('leaves out the button where full screen is not available and says what to do instead', () => {
    setSupport(false)
    render(<WindowTooSmall />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText(/Make the browser window bigger/)).toBeTruthy()
  })

  it('has a main landmark', () => {
    setSupport(true)
    render(<WindowTooSmall />)
    expect(screen.getByRole('main')).toBeTruthy()
  })
})
