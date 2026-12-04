import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Icon } from '@/board/icons.tsx'

export const CRASH_TITLE = 'Something went wrong.'
export const CRASH_SAVED = 'Your settings and calibration are saved.'
export const RESTART_LABEL = 'Restart the board'

interface Props {
  children: ReactNode
  /** What Restart does. Reloads the page; tests pass their own. */
  onRestart?: () => void
}

interface State {
  failed: boolean
}

/**
 * A crash must never leave a blank screen in front of someone who cannot reach a keyboard
 * (board-ui R18.1). This shows a 160 px restart button in the wood and brass style. The alarm
 * module lives outside React, so an alarm already sounding keeps sounding.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[planchette] screen crashed', error, info.componentStack)
  }

  private readonly restart = (): void => {
    if (this.props.onRestart) this.props.onRestart()
    else window.location.reload()
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children
    return (
      <main className="wood flex h-dvh flex-col items-center justify-center gap-6 px-6 text-center text-parchment" data-screen="error">
        <span aria-hidden className="text-ember">
          <Icon name="warning" size={72} />
        </span>
        <h1 className="engraved t-display-lg">{CRASH_TITLE}</h1>
        <p className="t-body max-w-xl">{CRASH_SAVED}</p>
        <button type="button" onClick={this.restart} className="plate-btn brass is-tall">
          {RESTART_LABEL}
        </button>
      </main>
    )
  }
}
