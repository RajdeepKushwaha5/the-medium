import { Icon } from '@/board/icons.tsx'
interface Props {
  /** The reason the engine gave, in plain words. Shown under the heading when there is one. */
  detail?: string | null
  onRetry: () => void
  onMouse: () => void
}
/**
 * Face tracking could not start on the GPU or the CPU (R6.8). The mouse, a keyboard or a single
 * switch still work, so the way forward is always on screen.
 */
const HEADING = 'Face tracking could not start on this device'
export function ModelErrorScreen({ detail, onRetry, onMouse }: Props): React.JSX.Element {
  return (
    <main className="wood onboard text-parchment" data-screen="model-error">
      <div style={{ width: '100%', maxWidth: 720 }}>
        <div role="alert" className="state-card">
          <div className="state-head">
            <span aria-hidden className="text-ember">
              <Icon name="warning" size={48} />
            </span>
            <h1 className="t-display-md">{HEADING}</h1>
          </div>
          {detail && detail.replace(/\.$/, '') !== HEADING && <p className="t-body">{detail}</p>}
          <p className="t-body">You can try again, or use the board with a mouse, a keyboard or a single switch.</p>
        </div>
      </div>
      <div className="onboard-actions">
        <button type="button" autoFocus onClick={onRetry} className="plate-btn brass">
          Try again
        </button>
        <button type="button" onClick={onMouse} className="plate-btn plaque">
          Use the mouse instead
        </button>
      </div>
    </main>
  )
}
