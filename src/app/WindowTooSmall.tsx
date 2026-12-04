import { NARROW_MIN_HEIGHT, NARROW_MIN_WIDTH } from './density.ts'
import { useFullscreen } from './fullscreen.ts'

/**
 * Shown instead of the board when the window is below the supported minimum (R4.4, R18.2).
 * A board that scrolls or clips is worse than a clear message, so no board is rendered.
 */
export function WindowTooSmall(): React.JSX.Element {
  const fullscreen = useFullscreen()
  return (
    <main className="wood flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-8 text-center">
      <h1 className="engraved t-display-lg">Make this window larger</h1>
      <p className="t-body max-w-2xl text-parchment">
        Planchette needs a window at least {NARROW_MIN_WIDTH} by {NARROW_MIN_HEIGHT}.{' '}
        {fullscreen.supported ? 'Press F11 or choose Full screen.' : 'Make the browser window bigger, or turn the device sideways.'}
      </p>
      {fullscreen.supported && (
        <button
          type="button"
          onClick={() => void fullscreen.toggle()}
          className="t-key-label min-h-[120px] min-w-[320px] rounded-2xl border-2 border-brass-300 bg-linear-to-b from-brass-300 to-brass-500 px-8 py-4 text-wood-900"
        >
          Full screen
        </button>
      )}
    </main>
  )
}
