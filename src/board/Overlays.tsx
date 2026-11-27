import { useEffect, useRef, useState } from 'react'
import { engine, type EngineFrame } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import { speak, stopSpeaking } from '@/voice/speak.ts'
import type { Settings } from '@/settings/store.ts'

/** R8.2: the pointer pauses and says so whenever the face is out of view. */
export function FaceLostBanner() {
  const snap = useEngineSnapshot()
  if (!snap.faceWarning || snap.source !== 'camera') return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center">
      <div className="rise flex items-center gap-3 rounded-full border border-ember/70 bg-wood-950/95 px-6 py-3 text-lg text-parchment shadow-2xl">
        <span className="size-3 rounded-full bg-ember candle-glow" aria-hidden />
        I can't see your face. The pointer is paused, nothing will be selected.
      </div>
    </div>
  )
}

const HELP_WORDS: Record<Settings['language'], string> = {
  en: 'Help, please. I need someone now.',
  hi: 'मदद कीजिए। मुझे अभी किसी की ज़रूरत है।',
}
const REPEAT_HELP_MS = 6000

/**
 * The emergency alert: loud alarm (started by the engine), full screen red,
 * and the board speaks a call for help every few seconds. Works with no
 * network. Only a caregiver click or key press stops it.
 */
export function EmergencyOverlay({ settings }: { settings: Settings }) {
  const snap = useEngineSnapshot()
  const stopRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!snap.emergency) return
    stopRef.current?.focus()
    const say = (): void => {
      void speak(HELP_WORDS[settings.language], { language: settings.language, voiceURI: settings.voiceURI, rate: 1 })
    }
    say()
    const timer = window.setInterval(say, REPEAT_HELP_MS)
    return () => {
      window.clearInterval(timer)
      stopSpeaking()
    }
  }, [snap.emergency, settings.language, settings.voiceURI])

  if (!snap.emergency) return null
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="sos-title" className="alarm-bg fixed inset-0 z-[60] flex flex-col items-center justify-center gap-8 p-8 text-center text-white">
      <h1 id="sos-title" className="font-display text-[clamp(3rem,9vw,8rem)] font-bold tracking-wider">Help needed</h1>
      <p className="max-w-2xl text-[clamp(1.2rem,2.4vw,2rem)]">
        The person using Planchette has asked for help. Please go to them now.
      </p>
      <button
        ref={stopRef}
        type="button"
        onClick={() => engine.clearEmergency()}
        className="rounded-2xl border-4 border-white bg-white px-10 py-6 text-[clamp(1.2rem,2.2vw,1.8rem)] font-bold text-[#7a0c06] shadow-2xl"
      >
        I'm here. Stop the alarm.
      </button>
    </div>
  )
}

/** R9: a small readout for tuning, toggled from settings or with the D key. */
export function DebugOverlay({ visible }: { visible: boolean }) {
  const snap = useEngineSnapshot()
  const [frame, setFrame] = useState<EngineFrame | null>(null)

  useEffect(() => {
    if (!visible) return
    let last = 0
    return engine.onFrame((f) => {
      // Five updates a second is plenty for reading numbers.
      if (performance.now() - last < 200) return
      last = performance.now()
      setFrame(f)
    })
  }, [visible])

  if (!visible) return null
  const raw = frame?.raw
  const lowFps = (frame?.fps ?? 30) < 24
  const rows: [string, string][] = [
    ['source', snap.source ?? 'none'],
    ['delegate', snap.delegate ?? '-'],
    ['fps', String(frame?.fps ?? 0)],
    ['mode', snap.mode],
    ['yaw', raw ? raw.yaw.toFixed(1) : '-'],
    ['pitch', raw ? raw.pitch.toFixed(1) : '-'],
    ['blink L', raw ? raw.blinkLeft.toFixed(2) : '-'],
    ['blink R', raw ? raw.blinkRight.toFixed(2) : '-'],
    ['face', raw ? (raw.faceLost ? 'lost' : 'ok') : '-'],
    ['hover', snap.hoveredTileId ?? '-'],
    ['calibrated', snap.calibrated ? 'yes' : 'defaults'],
  ]
  return (
    <div className="pointer-events-none fixed bottom-16 left-4 z-40 rounded-xl border border-brass-700 bg-wood-950/90 p-3 font-mono text-xs text-parchment">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-6">
          <span className="text-brass-500">{k}</span>
          <span className={k === 'fps' && lowFps ? 'font-bold text-danger' : ''}>{v}</span>
        </div>
      ))}
    </div>
  )
}

export function LoadingScreen({ message }: { message: string }) {
  return (
    <div className="wood flex h-dvh flex-col items-center justify-center gap-6 text-center">
      <div className="size-16 rounded-full border-4 border-brass-700 border-t-glow motion-safe:animate-spin" aria-hidden />
      <p className="engraved text-2xl" role="status">{message}</p>
    </div>
  )
}
