import { Tile } from './Tile.tsx'

export type Page = 'replies' | 'needs' | 'spell'

export type MicState = 'unsupported' | 'off' | 'paused' | 'listening'

/** Short word on the tile, and the full sentence for assistive technology (R8.4). */
export const MIC_TEXT: Record<MicState, { word: string; label: string }> = {
  unsupported: { word: 'No mic', label: 'Mic, not available here' },
  off: { word: 'Off', label: 'Mic, not listening. Choose to start listening.' },
  paused: { word: 'Paused', label: 'Mic, paused while speaking' },
  listening: { word: 'Listening', label: 'Mic, listening. Choose to stop listening.' },
}

export function micState(supported: boolean, wanted: boolean, paused: boolean): MicState {
  if (!supported) return 'unsupported'
  if (!wanted) return 'off'
  return paused ? 'paused' : 'listening'
}

/** R8.8: the name says what the switch does to privacy, in plain words. */
export function cloudLabel(cloudOn: boolean): string {
  return cloudOn
    ? 'Smart replies, on. Only text is sent. Video never leaves this device.'
    : 'Smart replies, off. Using offline replies.'
}

interface CaregiverProps {
  mic: MicState
  micLive: boolean
  cloudOn: boolean
  fullscreen: { supported: boolean; active: boolean }
  /** In glance mode these tiles are never head targets (R12.2). */
  pointerOnly?: boolean
  onToggleMic: () => void
  onType: () => void
  onToggleCloud: () => void
  onToggleFullscreen: () => void
  onSettings: () => void
}

/**
 * The five caregiver tiles: Mic, Type, Smart replies, Full screen, Settings. They sit in the right
 * hand rail column, or in the strip in glance mode. Each is 120 px or more.
 */
export function CaregiverTiles({
  mic,
  micLive,
  cloudOn,
  fullscreen,
  pointerOnly = false,
  onToggleMic,
  onType,
  onToggleCloud,
  onToggleFullscreen,
  onSettings,
}: CaregiverProps) {
  const micText = MIC_TEXT[mic]
  return (
    <>
      <Tile
        id="ctl-mic"
        tone="brass"
        className="tile-rail"
        icon={mic === 'listening' || mic === 'paused' ? 'mic' : 'mic-off'}
        iconSize={28}
        pressed={mic === 'listening' || mic === 'paused'}
        disabled={mic === 'unsupported'}
        pointerOnly={pointerOnly}
        label={micText.label}
        onSelect={onToggleMic}
      >
        <span className="t-key-label rail-label">Mic</span>
        <span className="t-caption flex items-center gap-1.5">
          {micLive && <span aria-hidden className="mic-dot dot-pulse" />}
          {micText.word}
        </span>
      </Tile>
      <Tile id="ctl-type" tone="brass" className="tile-rail" icon="type" iconSize={28} pointerOnly={pointerOnly} onSelect={onType}>
        <span className="t-key-label rail-label">Type</span>
      </Tile>
      <Tile
        id="ctl-cloud"
        tone="brass"
        className="tile-rail"
        icon={cloudOn ? 'cloud' : 'cloud-off'}
        iconSize={28}
        pressed={cloudOn}
        pointerOnly={pointerOnly}
        label={cloudLabel(cloudOn)}
        onSelect={onToggleCloud}
      >
        <span className="t-key-label rail-label">Smart replies</span>
        <span className="t-caption">{cloudOn ? 'On' : 'Off'}</span>
      </Tile>
      <Tile
        id="ctl-fullscreen"
        tone="brass"
        className="tile-rail"
        icon="fullscreen"
        iconSize={28}
        disabled={!fullscreen.supported}
        pointerOnly={pointerOnly}
        label={fullscreen.active ? 'Leave full screen' : 'Full screen'}
        onSelect={onToggleFullscreen}
      >
        <span className="t-key-label rail-label">{fullscreen.active ? 'Leave full screen' : 'Full screen'}</span>
      </Tile>
      <Tile id="ctl-settings" tone="brass" className="tile-rail" icon="settings" iconSize={28} pointerOnly={pointerOnly} onSelect={onSettings}>
        <span className="t-key-label rail-label">Settings</span>
      </Tile>
    </>
  )
}

interface RailProps extends Omit<CaregiverProps, 'pointerOnly'> {
  page: Page
  onPage: (page: Page) => void
  speaking: boolean
  /** The speaker has said something, so Say again has something to say. */
  canRepeat: boolean
  onSayAgain: () => void
  onStop: () => void
  onHelp: () => void
}

/**
 * The two column rail (R8.6). Left: the speaker's pages, Say again (Stop while speaking), and Call
 * for help. Right: the caregiver controls. Five tiles a column, each 120 px or more.
 */
export function Rail({ page, onPage, speaking, canRepeat, onSayAgain, onStop, onHelp, ...caregiver }: RailProps) {
  const pageTile = (id: Page, label: string, icon: 'replies' | 'needs' | 'spell') => (
    <Tile id={`nav-${id}`} tone="brass" className="tile-rail" icon={icon} iconSize={28} current={page === id} onSelect={() => onPage(id)}>
      <span className="t-key-label rail-label">{label}</span>
    </Tile>
  )
  return (
    <div className="board-rail">
      <nav aria-label="Board pages" className="rail-col">
        {pageTile('replies', 'Replies', 'replies')}
        {pageTile('needs', 'Needs', 'needs')}
        {pageTile('spell', 'Spell', 'spell')}
        {speaking ? (
          <Tile id="nav-stop" tone="lit" className="tile-rail" icon="stop" iconSize={28} onSelect={onStop}>
            <span className="t-key-label rail-label">Stop</span>
          </Tile>
        ) : (
          <Tile id="nav-repeat" tone="brass" className="tile-rail" icon="again" iconSize={28} disabled={!canRepeat} onSelect={onSayAgain}>
            <span className="t-key-label rail-label">Say again</span>
          </Tile>
        )}
        <Tile id="nav-help" tone="danger" className="tile-rail" icon="help" iconSize={28} onSelect={onHelp}>
          <span className="t-key-label rail-label">Call for help</span>
        </Tile>
      </nav>
      <div role="region" aria-label="Caregiver controls" className="rail-col">
        <CaregiverTiles {...caregiver} />
      </div>
    </div>
  )
}
