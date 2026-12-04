/**
 * Tour.tsx
 * "Try it in 60 seconds" (board-ui, judge facing): the real board UI, the mouse as the pointer
 * (the planchette follows the mouse, the dwell ring fills, clicks also work), three scripted
 * exchanges from `script.ts`, then an end card. Nothing here writes to the profile, the usage
 * counts or the history storage: `useTourConversation` keeps its own state in memory only, and
 * this screen never imports `@/profile` or `@/settings/store`.
 */
import { useEffect, useMemo, useState } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import { HistoryStrip } from '@/board/HistoryStrip.tsx'
import { PlanchetteCursor } from '@/board/PlanchetteCursor.tsx'
import { Replies } from '@/board/Replies.tsx'
import { Strip } from '@/board/Strip.tsx'
import type { ReplySourceChip } from '@/board/replySource.ts'
import { listVoices } from '@/voice/speak.ts'
import { RECORDED_LABEL, TOUR_SCRIPT } from './script.ts'
import { useTourConversation } from './useTourConversation.ts'

export const TOUR_CHIP: ReplySourceChip = { id: 'off', text: RECORDED_LABEL }

/** A voice for the partner's question that is not the one the reply will use, when there are two
 * or more voices installed. With only one voice (or none), both sides share it. */
function partnerVoiceURI(replyVoiceURI: string | null): string | null {
  const voices = listVoices()
  const other = voices.find((v) => v.voiceURI !== replyVoiceURI)
  return other?.voiceURI ?? null
}

interface TourProps {
  onStartWithCamera: () => void
  onExit: () => void
}

type TourScreen = 'board' | 'end'

export function Tour({ onStartWithCamera, onExit }: TourProps): React.JSX.Element {
  const [screen, setScreen] = useState<TourScreen>('board')
  const [emergencyPreview, setEmergencyPreview] = useState(false)
  const partnerVoice = useMemo(() => partnerVoiceURI(null), [])
  const conv = useTourConversation('en', partnerVoice)
  const snap = useEngineSnapshot()

  // The mouse is the pointer for the whole tour: no camera, no permission prompt.
  useEffect(() => {
    engine.startMouse()
    return () => engine.stop()
  }, [])

  useEffect(() => engine.restartScan(), [conv.suggestions])

  useEffect(() => {
    if (conv.done) setScreen('end')
  }, [conv.done])

  const choose = (text: string): void => {
    conv.say(text)
  }

  if (screen === 'end') {
    return <TourEndCard onStartWithCamera={onStartWithCamera} onPreviewEmergency={() => setEmergencyPreview(true)} onExit={onExit} />
  }

  const root = ['wood', 'board', 'tour-board', snap.source === 'mouse' ? 'cursor-none' : ''].filter(Boolean)

  return (
    <>
      <div className={root.join(' ')} data-tour>
        <div className="tour-banner t-caption" data-tour-banner>
          <span>Tour: question {Math.min(conv.answered + 1, TOUR_SCRIPT.length)} of {TOUR_SCRIPT.length}</span>
          <button type="button" className="tour-exit-link" onClick={onExit}>
            Exit tour
          </button>
        </div>
        <Strip
          heard={conv.heard}
          interim=""
          lang="en"
          chip={TOUR_CHIP}
          thinking={false}
          spokenText={conv.spokenText}
          speaking={conv.speaking}
          speakFailed={conv.speakFailed}
          micError={null}
        />
        <main className="board-page" aria-label="Replies">
          <Replies suggestions={conv.suggestions} thinking={false} language="en" speakingText={conv.speaking ? conv.spokenText : null} onChoose={(text) => choose(text)} />
        </main>
        <HistoryStrip turns={conv.history} count={3} />
      </div>
      <PlanchetteCursor />
      {emergencyPreview && <TourEmergencyPreview onClose={() => setEmergencyPreview(false)} />}
    </>
  )
}

function TourEndCard({
  onStartWithCamera,
  onPreviewEmergency,
  onExit,
}: {
  onStartWithCamera: () => void
  onPreviewEmergency: () => void
  onExit: () => void
}): React.JSX.Element {
  const [emergencyPreview, setEmergencyPreview] = useState(false)
  return (
    <div className="wood landing tour-end" data-tour-end>
      <main className="tour-end-card">
        <h1 className="engraved t-display-lg">That was the 60 second tour.</h1>
        <section aria-labelledby="tour-real-title" className="landing-card plaque">
          <h2 id="tour-real-title" className="engraved t-display-md">
            What was real
          </h2>
          <p className="t-body">
            The board, the planchette following your pointer, the dwell ring, choosing a reply, and the voice speaking it aloud:
            all real, the same code the board runs.
          </p>
        </section>
        <section aria-labelledby="tour-recorded-title" className="landing-card plaque">
          <h2 id="tour-recorded-title" className="engraved t-display-md">
            What was recorded
          </h2>
          <p className="t-body">{RECORDED_LABEL}: the four replies for each question were written in advance, not suggested live.</p>
        </section>
        <div className="tour-end-actions">
          <button type="button" onClick={onStartWithCamera} className="plate-btn brass">
            <span className="engraved t-display-md">Start with your camera</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEmergencyPreview(true)
              onPreviewEmergency()
            }}
            className="plate-btn"
          >
            <span className="engraved t-display-md">See the emergency alert</span>
          </button>
        </div>
        <button type="button" onClick={onExit} className="dial-replay t-body">
          Exit tour
        </button>
      </main>
      {emergencyPreview && <TourEmergencyPreview onClose={() => setEmergencyPreview(false)} />}
    </div>
  )
}

/**
 * A preview of the emergency alert for the tour: the same look as the real one, but the alarm
 * sound is muted, it is clearly labelled "Tour" so nobody mistakes it for a real alert, and one
 * press of the single button closes it. It never calls `engine.triggerEmergency()`, so the real
 * alarm (Web Audio) never starts and the input engine's emergency state is never touched.
 */
export function TourEmergencyPreview({ onClose }: { onClose: () => void }): React.JSX.Element {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="tour-sos-title"
      aria-describedby="tour-sos-text"
      data-tour-emergency
      className="alarm-bg fixed inset-0 z-[60] flex flex-col items-center justify-center gap-6 overflow-hidden p-8 text-center text-white"
    >
      <span className="tour-badge t-caption">Tour: the alarm sound is muted</span>
      <h1 id="tour-sos-title" className="t-emergency-title">
        HELP NEEDED
      </h1>
      <p id="tour-sos-text" className="t-partner max-w-3xl">
        This is what the emergency alert looks like. In the real board it also sounds a loud alarm and speaks a call for help,
        offline, every 6 seconds, until a caregiver stops it.
      </p>
      <button type="button" onClick={onClose} className="alert-stop mt-2 max-w-full">
        Close this preview
      </button>
    </div>
  )
}
