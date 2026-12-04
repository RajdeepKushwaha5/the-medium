import { useEffect, useRef } from 'react'
import { useFocusTrap } from '@/app/useFocusTrap.ts'
import { Icon } from '@/board/icons.tsx'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import type { Settings } from '@/settings/store.ts'
import { speak, stopSpeaking } from '@/voice/speak.ts'
/** What the board says aloud, in the speaker's language. It is also written on the alert. */
export const HELP_WORDS: Record<Settings['language'], string> = {
  en: 'Help, please. I need someone now.',
  hi: 'मदद कीजिए। मुझे अभी किसी की ज़रूरत है।',
}
export const HELP_SENTENCE = 'The person using The Medium has asked for help. Please go to them now.'
export const STOP_LABEL = "I'm here. Stop the alarm."
/** The call for help is spoken again this often (R17.2). */
export const REPEAT_HELP_MS = 6000
/**
 * The emergency alert (R17, design.md section 5.12): full screen, the one sudden change allowed.
 * The alarm tone is started by the engine, and the call for help is spoken at once and every 6 s,
 * in the chosen language. Nothing here uses the network: the tone is made with Web Audio and the
 * speech comes from the browser's voices (a local voice is preferred when offline).
 *
 * Only a caregiver stops it, with one press of the large button by mouse, keyboard or switch. The
 * button has no `data-tile-id`, so the head pointer cannot reach it, and a head gesture cannot
 * clear the alert by accident (R17.5).
 */
export function EmergencyOverlay({ settings }: { settings: Settings }): React.JSX.Element | null {
  const snap = useEngineSnapshot()
  const rootRef = useRef<HTMLDivElement>(null)
  const stopRef = useRef<HTMLButtonElement>(null)
  useFocusTrap(rootRef, snap.emergency)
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
    <div
      ref={rootRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sos-title"
      aria-describedby="sos-text"
      data-emergency
      className="alarm-bg fixed inset-0 z-[60] flex flex-col items-center justify-center gap-6 overflow-hidden p-8 text-center text-white"
    >
      <span aria-hidden className="text-white">
        <Icon name="warning" size={120} />
      </span>
      <h1 id="sos-title" className="t-emergency-title">
        HELP NEEDED
      </h1>
      <p id="sos-text" className="t-partner max-w-3xl">
        {HELP_SENTENCE}
      </p>
      <p lang={settings.language} data-help-words className="t-partner max-w-3xl font-bold">
        {HELP_WORDS[settings.language]}
      </p>
      <button ref={stopRef} type="button" onClick={() => engine.clearEmergency()} className="alert-stop mt-2 max-w-full">
        {STOP_LABEL}
      </button>
    </div>
  )
}
