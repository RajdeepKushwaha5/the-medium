/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CRASH_SAVED, CRASH_TITLE, ErrorBoundary, RESTART_LABEL } from './ErrorBoundary.tsx'

const css = readFileSync(resolve(process.cwd(), 'src/app/theme.css'), 'utf8')

function Boom(): React.JSX.Element {
  throw new Error('a screen crashed')
}

beforeEach(() => {
  // React and the boundary both log the caught error; keep the test output readable.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ErrorBoundary (R18.1)', () => {
  it('shows its children while nothing has crashed', () => {
    render(
      <ErrorBoundary>
        <p>The board</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText('The board')).toBeTruthy()
    expect(screen.queryByRole('button', { name: RESTART_LABEL })).toBeNull()
  })

  it('shows the three texts after a child throws', () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(CRASH_TITLE)
    expect(CRASH_TITLE).toBe('Something went wrong.')
    expect(screen.getByText(CRASH_SAVED)).toBeTruthy()
    expect(CRASH_SAVED).toBe('Your settings and calibration are saved.')
    expect(screen.getByRole('button', { name: 'Restart the board' })).toBeTruthy()
  })

  it('gives the restart button at least 160 px of height and 320 px of width by its class', () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    const button = screen.getByRole('button', { name: RESTART_LABEL })
    expect(button.className).toContain('plate-btn')
    expect(button.className).toContain('is-tall')
    const at = css.indexOf('.plate-btn.is-tall {')
    expect(at).toBeGreaterThanOrEqual(0)
    const body = css.slice(at, css.indexOf('}', at))
    expect(Number(body.match(/min-height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(160)
    expect(Number(body.match(/min-width:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(320)
  })

  it('restarts when the button is chosen', () => {
    const onRestart = vi.fn()
    render(
      <ErrorBoundary onRestart={onRestart}>
        <Boom />
      </ErrorBoundary>,
    )
    fireEvent.click(screen.getByRole('button', { name: RESTART_LABEL }))
    expect(onRestart).toHaveBeenCalledTimes(1)
  })

  it('uses the wood and brass style, with an icon so meaning does not rely on colour', () => {
    const { container } = render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(container.querySelector('main')?.className).toContain('wood')
    expect(screen.getByRole('button', { name: RESTART_LABEL }).className).toContain('brass')
    expect(container.querySelector('[data-icon="warning"]')).not.toBeNull()
  })
})
