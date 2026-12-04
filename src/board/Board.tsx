import { useCallback, useEffect, useRef, useState } from 'react'
import { useDensity } from '@/app/density.ts'
import { useFullscreen } from '@/app/fullscreen.ts'
import { WindowTooSmall } from '@/app/WindowTooSmall.tsx'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import { settingsStore, type Settings, type SpeakerData } from '@/settings/store.ts'
import { partnerListener, useListenState } from '@/voice/listen.ts'
import { Glance } from './Glance.tsx'
import { HistoryStrip } from './HistoryStrip.tsx'
import { Needs } from './Needs.tsx'
import { Rail, CaregiverTiles, micState, type Page } from './Rail.tsx'
import { Replies } from './Replies.tsx'
import { replySourceChip } from './replySource.ts'
import { Spell } from './Spell.tsx'
import { Strip } from './Strip.tsx'
import { TypeDialog } from './TypeDialog.tsx'
import { useConversation } from './useConversation.ts'
import { useOnline } from './useOnline.ts'

interface BoardProps {
  settings: Settings
  speaker: SpeakerData
  onOpenSettings: () => void
}

/** How many turns the history strip shows: three, or two where the strip is shorter (R13.4). */
const HISTORY_LINES = { roomy: 3, compact: 2, large: 3, tooSmall: 2 } as const

/** The microphone message when speech recognition cannot run here (R18.3). */
export const NO_MIC_TEXT = 'The microphone is not available here. Use Type.'

/**
 * The talking board. One layout system (design.md section 5): the strip, a page, the history and
 * the rail, sized by the density. The letter board takes the whole window, and glance mode swaps
 * the rail and the history for four large targets. Nothing here scrolls.
 */
export function Board({ settings, speaker, onOpenSettings }: BoardProps) {
  const density = useDensity()
  const conv = useConversation(settings, speaker)
  const snap = useEngineSnapshot()
  const listen = useListenState()
  const online = useOnline()
  const fullscreen = useFullscreen()
  const [page, setPage] = useState<Page>('replies')
  const [typing, setTyping] = useState(false)
  const [spelled, setSpelled] = useState('')
  const [announcement, setAnnouncement] = useState({ text: '', count: 0 })
  const announce = useCallback((text: string): void => setAnnouncement((a) => ({ text, count: a.count + 1 })), [])

  // Listen to the partner while the board is open.
  useEffect(() => {
    if (settings.listening) partnerListener.start(settings.language)
    else partnerListener.stop()
  }, [settings.listening, settings.language])
  const { partnerSaid } = conv
  useEffect(() => partnerListener.onHeard(partnerSaid), [partnerSaid])
  useEffect(() => () => partnerListener.stop(), [])

  // A new question brings the replies forward.
  useEffect(() => {
    if (conv.heard) setPage('replies')
  }, [conv.heard])

  // Scanning restarts from the top whenever the tiles change.
  useEffect(() => engine.restartScan(), [page, settings.mode, typing])

  // Tell assistive technology when new smart replies arrive (R9.3).
  const firstReply = conv.suggestions[0]?.id ?? ''
  const announcedReplies = useRef('')
  useEffect(() => {
    if (firstReply.startsWith('ai-') && announcedReplies.current !== firstReply) {
      announcedReplies.current = firstReply
      announce('New replies')
    }
  }, [firstReply, announce])

  const choose = useCallback(
    (text: string, id: string): void => {
      announce(`Chosen: ${text}`)
      conv.say(text, id)
    },
    [announce, conv],
  )

  const glance = snap.mode === 'glance'
  const faceLost = snap.source === 'camera' && snap.faceWarning
  const dimmed = faceLost || conv.speaking
  const root = ['wood', 'board', dimmed ? 'is-dimmed' : '', faceLost ? 'is-face-lost' : '', snap.source === 'mouse' ? 'cursor-none' : ''].filter(Boolean)
  const chip = replySourceChip({ cloudOn: settings.cloudSuggestions, online, lastRequestOk: conv.lastRequestOk })
  const mic = micState(listen.supported, settings.listening, listen.paused)
  const micError = !listen.supported ? NO_MIC_TEXT : listen.error
  const status = (
    <div role="status" aria-live="polite" className="sr-only" data-announcer>
      {announcement.text}
      {announcement.count % 2 === 0 ? '' : '\u200b'}
    </div>
  )

  const caregiver = (pointerOnly: boolean) => (
    <CaregiverTiles
      mic={mic}
      micLive={settings.listening && listen.active && !listen.paused}
      cloudOn={settings.cloudSuggestions}
      fullscreen={{ supported: fullscreen.supported, active: fullscreen.active }}
      pointerOnly={pointerOnly}
      onToggleMic={() => settingsStore.set({ listening: !settings.listening })}
      onType={() => setTyping(true)}
      onToggleCloud={() => settingsStore.set({ cloudSuggestions: !settings.cloudSuggestions })}
      onToggleFullscreen={() => void fullscreen.toggle()}
      onSettings={onOpenSettings}
    />
  )

  const strip = (
    <Strip
      heard={conv.heard}
      interim={listen.interim}
      lang={settings.language}
      chip={chip}
      thinking={conv.thinking}
      spokenText={conv.spokenText}
      speaking={conv.speaking}
      speakFailed={conv.speakFailed}
      micError={micError}
      glance={glance}
    >
      {glance ? caregiver(true) : null}
    </Strip>
  )

  const dialog = (
    <TypeDialog
      open={typing}
      onSubmit={(text) => {
        announce(`They said: ${text}`)
        conv.partnerSaid(text)
      }}
      onClose={() => setTyping(false)}
    />
  )

  if (density === 'tooSmall') return <WindowTooSmall />

  if (glance) {
    return (
      <>
        <div className={[...root, 'board-glance'].join(' ')}>
          {strip}
          <Glance
            suggestions={conv.suggestions}
            language={settings.language}
            resetKey={conv.heard}
            onChoose={choose}
            onHelp={() => engine.triggerEmergency()}
          />
        </div>
        {dialog}
        {status}
      </>
    )
  }

  if (page === 'spell') {
    return (
      <>
        <Spell
          className={root.filter((c) => c !== 'board').join(' ')}
          message={spelled}
          onMessage={setSpelled}
          personalWords={[...speaker.people, ...speaker.likes].flatMap((w) => w.split(/[\s()]+/)).filter((w) => w.length > 2)}
          onSpeak={(text) => {
            choose(text, '')
            setSpelled('')
            setPage('replies')
          }}
          onBack={() => setPage('replies')}
          onHelp={() => engine.triggerEmergency()}
          language={settings.language}
        />
        {dialog}
        {status}
      </>
    )
  }

  return (
    <>
      <div className={root.join(' ')}>
        {strip}
        <main className="board-page" aria-label={page === 'replies' ? 'Replies' : 'Quick needs'}>
          {page === 'replies' ? (
            <Replies suggestions={conv.suggestions} thinking={conv.thinking} language={settings.language} speakingText={conv.speaking ? conv.spokenText : null} onChoose={choose} />
          ) : (
            <Needs language={settings.language} speakingText={conv.speaking ? conv.spokenText : null} onChoose={choose} />
          )}
        </main>
        <HistoryStrip turns={conv.history} count={HISTORY_LINES[density]} />
        <Rail
          page={page}
          onPage={setPage}
          speaking={conv.speaking}
          canRepeat={conv.history.some((t) => t.who === 'speaker')}
          onSayAgain={conv.repeatLast}
          onStop={conv.stop}
          onHelp={() => engine.triggerEmergency()}
          mic={mic}
          micLive={settings.listening && listen.active && !listen.paused}
          cloudOn={settings.cloudSuggestions}
          fullscreen={{ supported: fullscreen.supported, active: fullscreen.active }}
          onToggleMic={() => settingsStore.set({ listening: !settings.listening })}
          onType={() => setTyping(true)}
          onToggleCloud={() => settingsStore.set({ cloudSuggestions: !settings.cloudSuggestions })}
          onToggleFullscreen={() => void fullscreen.toggle()}
          onSettings={onOpenSettings}
        />
      </div>
      {dialog}
      {status}
    </>
  )
}
