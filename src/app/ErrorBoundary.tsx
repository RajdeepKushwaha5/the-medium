import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  failed: boolean
}

/**
 * A crash must never leave a blank screen in front of someone who cannot
 * reach a keyboard. This shows a large restart button instead; the alarm
 * module lives outside React, so an alarm already sounding keeps sounding.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[planchette] screen crashed', error, info.componentStack)
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children
    return (
      <div className="wood flex h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
        <p className="engraved text-3xl">Something went wrong.</p>
        <p className="max-w-md text-lg text-parchment/80">The board needs a moment to restart. Your settings and calibration are saved.</p>
        <button type="button" onClick={() => window.location.reload()} className="min-h-[120px] min-w-[240px] rounded-2xl border border-brass-300 bg-gradient-to-b from-brass-300 to-brass-500 px-8 py-5 text-xl font-bold text-wood-900">
          Restart the board
        </button>
      </div>
    )
  }
}
