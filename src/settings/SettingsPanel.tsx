import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MAX_DWELL_MS, MIN_DWELL_MS, type GestureMode } from '@/input/gestures.ts'
import type { EmergencyTrigger } from '@/safety/emergency.ts'
import { startAlarm, stopAlarm } from '@/safety/alarm.ts'
import { isSpeechSupported, listVoices, speak } from '@/voice/speak.ts'
import { MAX_SCAN_MS, MIN_SCAN_MS, settingsStore, speakerStore, useSettings, useSpeaker, type Language } from './store.ts'

interface SettingsPanelProps {
  open: boolean
  onClose: () => void
  onRecalibrate: (() => void) | null
  onExit: () => void
}

const MODES: { value: GestureMode; label: string; hint: string }[] = [
  { value: 'dwell', label: 'Dwell', hint: 'Hold the planchette on a tile.' },
  { value: 'longBlink', label: 'Long blink', hint: 'Close both eyes a little longer than a normal blink.' },
  { value: 'glance', label: 'Glance', hint: 'Four huge corners, for very small movements.' },
  { value: 'switch', label: 'Switch scanning', hint: 'Tiles light up in turn; press the switch (space bar).' },
]

const TRIGGERS: { value: EmergencyTrigger; label: string; hint: string }[] = [
  { value: 'lookUp', label: 'Look up and hold', hint: 'Two seconds above the top of the screen. Safe while sleeping.' },
  { value: 'eyesClosed', label: 'Eyes closed', hint: 'Three seconds with both eyes shut. Can fire if they fall asleep.' },
  { value: 'off', label: 'Off', hint: 'Only the Call for help tile.' },
]

function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => listVoices())
  useEffect(() => {
    if (!isSpeechSupported()) return
    const update = (): void => setVoices(listVoices())
    window.speechSynthesis.addEventListener('voiceschanged', update)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])
  return voices
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-brass-700/50 py-5 first:border-t-0">
      <h3 className="engraved mb-3 text-base">{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  )
}

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { value: T; label: string; hint: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{name}</legend>
      {options.map((o) => (
        <label key={o.value} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${value === o.value ? 'border-brass-400 bg-wood-700' : 'border-brass-700/50'}`}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1 accent-[var(--color-brass-400)]" />
          <span>
            <span className="block font-bold text-parchment">{o.label}</span>
            <span className="block text-sm text-parchment/70">{o.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block font-bold text-parchment">{label}</span>
        {hint && <span className="block text-sm text-parchment/70">{hint}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5 accent-[var(--color-brass-400)]" />
    </label>
  )
}

const field = 'w-full rounded-lg border border-brass-700 bg-wood-950 px-3 py-2 text-parchment placeholder:text-parchment/35'

export function SettingsPanel({ open, onClose, onRecalibrate, onExit }: SettingsPanelProps) {
  const settings = useSettings()
  const speaker = useSpeaker()
  const voices = useVoices()
  const panelRef = useRef<HTMLDivElement>(null)
  const [testingAlarm, setTestingAlarm] = useState(false)

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!testingAlarm) return
    startAlarm()
    const t = window.setTimeout(() => setTestingAlarm(false), 1500)
    return () => {
      window.clearTimeout(t)
      stopAlarm()
    }
  }, [testingAlarm])

  if (!open) return null
  const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(settings.language))

  return (
    <div className="fixed inset-0 z-[55] flex justify-end bg-black/55" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="wood rise h-full w-full max-w-md overflow-y-auto border-l border-brass-700 px-6 pb-10 pt-6 outline-none"
      >
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="engraved text-2xl">Settings</h2>
          <button type="button" onClick={onClose} className="rounded-full border border-brass-500 px-4 py-2 font-bold text-brass-300">Done</button>
        </div>
        <p className="mt-2 text-sm text-parchment/70">For the caregiver. Changes are saved on this device.</p>

        <Section title="How to choose">
          <Choice name="mode" value={settings.mode} options={MODES} onChange={(mode) => settingsStore.set({ mode })} />
          <label className="flex flex-col gap-1">
            <span className="font-bold">Dwell time: {(settings.dwellMs / 1000).toFixed(1)} s</span>
            <input type="range" min={MIN_DWELL_MS} max={MAX_DWELL_MS} step={100} value={settings.dwellMs} onChange={(e) => settingsStore.set({ dwellMs: Number(e.target.value) })} className="accent-[var(--color-brass-400)]" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold">Scanning speed: {(settings.scanMs / 1000).toFixed(1)} s per tile</span>
            <input type="range" min={MIN_SCAN_MS} max={MAX_SCAN_MS} step={100} value={settings.scanMs} onChange={(e) => settingsStore.set({ scanMs: Number(e.target.value) })} className="accent-[var(--color-brass-400)]" />
          </label>
          <Toggle label="Soft chime on each choice" checked={settings.chime} onChange={(chime) => settingsStore.set({ chime })} />
        </Section>

        <Section title="Voice">
          <label className="flex flex-col gap-1">
            <span className="font-bold">Language</span>
            <select value={settings.language} onChange={(e) => settingsStore.set({ language: e.target.value as Language, voiceURI: null })} className={field}>
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold">Voice</span>
            <select value={settings.voiceURI ?? ''} onChange={(e) => settingsStore.set({ voiceURI: e.target.value || null })} className={field}>
              <option value="">Best available</option>
              {langVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>
              ))}
            </select>
            {langVoices.length === 0 && <span className="text-sm text-ember">No voice for this language in this browser. Chrome and Edge include Hindi voices.</span>}
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold">Speaking speed</span>
            <input type="range" min={0.6} max={1.4} step={0.05} value={settings.speechRate} onChange={(e) => settingsStore.set({ speechRate: Number(e.target.value) })} className="accent-[var(--color-brass-400)]" />
          </label>
          <button
            type="button"
            onClick={() => void speak(settings.language === 'hi' ? 'नमस्ते, मैं प्लांशेट हूँ।' : 'Hello, this is my voice.', { language: settings.language, voiceURI: settings.voiceURI, rate: settings.speechRate })}
            className="self-start rounded-full border border-brass-500 px-4 py-2 text-brass-300"
          >
            Test voice
          </button>
        </Section>

        <Section title="Listening and replies">
          <Toggle label="Listen to the conversation" hint="Uses the browser's speech recognition." checked={settings.listening} onChange={(listening) => settingsStore.set({ listening })} />
          <Toggle
            label="Smart replies"
            hint="Sends only the words of the conversation (never video) to suggest replies. Off means fully offline."
            checked={settings.cloudSuggestions}
            onChange={(cloudSuggestions) => settingsStore.set({ cloudSuggestions })}
          />
        </Section>

        <Section title="Emergency signal">
          <Choice name="trigger" value={settings.emergencyTrigger} options={TRIGGERS} onChange={(emergencyTrigger) => settingsStore.set({ emergencyTrigger })} />
          <button type="button" onClick={() => setTestingAlarm(true)} disabled={testingAlarm} className="self-start rounded-full border border-danger/70 px-4 py-2 text-danger disabled:opacity-60">
            {testingAlarm ? 'Playing...' : 'Test the alarm sound'}
          </button>
        </Section>

        <Section title="About the speaker">
          <p className="text-sm text-parchment/70">These make suggestions sound like them. Stored only on this device.</p>
          <label className="flex flex-col gap-1">
            <span className="font-bold">Name</span>
            <input value={speaker.name} onChange={(e) => speakerStore.set({ name: e.target.value })} className={field} placeholder="Ravi" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold">People in their life</span>
            <input value={speaker.people} onChange={(e) => speakerStore.set({ people: e.target.value })} className={field} placeholder="Asha (daughter), Dr Mehta, Sunil (friend)" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold">Things they love</span>
            <input value={speaker.likes} onChange={(e) => speakerStore.set({ likes: e.target.value })} className={field} placeholder="cricket, masala chai, old Kishore Kumar songs" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold">Things they often say (one per line)</span>
            <textarea value={speaker.phrases} onChange={(e) => speakerStore.set({ phrases: e.target.value })} rows={4} className={field} placeholder={'Put the cricket on!\nWhere is Asha?'} />
          </label>
        </Section>

        <Section title="Camera">
          {onRecalibrate && (
            <button type="button" onClick={onRecalibrate} className="self-start rounded-full border border-brass-500 px-4 py-2 text-brass-300">Calibrate again</button>
          )}
          <Toggle label="Show tracking numbers" hint="Frames per second, head angles and blink scores. Also the D key." checked={settings.debug} onChange={(debug) => settingsStore.set({ debug })} />
        </Section>

        <Section title="Leave">
          <button type="button" onClick={onExit} className="self-start rounded-full border border-brass-700 px-4 py-2 text-parchment/80">Stop the camera and go back to the start</button>
        </Section>
      </div>
    </div>
  )
}
