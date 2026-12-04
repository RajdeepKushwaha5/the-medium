import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useFocusTrap } from '@/app/useFocusTrap.ts'
import { MAX_DWELL_MS, MIN_DWELL_MS, type GestureMode } from '@/input/gestures.ts'
import { installedLanguageCodes, packFor } from '@/lang/registry.ts'
import { validatePack } from '@/lang/validate.ts'
import { useProfileStorageMode } from '@/profile/useProfile.ts'
import type { EmergencyTrigger } from '@/safety/emergency.ts'
import { startAlarm, stopAlarm } from '@/safety/alarm.ts'
import { PHRASE_IDS, QUICK_NEED_IDS } from '@/suggest/phrases.ts'
import { isSpeechSupported, listVoices, speak } from '@/voice/speak.ts'
import { ChoiceGroup, SectionHeader, StepPicker, StepSlider, SwitchRow, type ChoiceOption } from './controls.tsx'
import { MAX_SCAN_MS, MIN_SCAN_MS, settingsStore, updateSpeaker, useSettings, useSpeaker, type Language } from './store.ts'
import { useListDraft } from './useListDraft.ts'
interface SettingsPanelProps {
  open: boolean
  onClose: () => void
  onRecalibrate: (() => void) | null
  onExit: () => void
}
export const STORAGE_BLOCKED_TEXT = 'This browser is not saving settings. They will be lost when you close this tab.'
export const SETTINGS_LINE = 'For the caregiver. Saved on this device.'
const MODES: ChoiceOption<GestureMode>[] = [
  { value: 'dwell', label: 'Dwell', hint: 'Hold the planchette on a tile.' },
  { value: 'longBlink', label: 'Long blink', hint: 'Close both eyes a little longer than a normal blink.' },
  { value: 'glance', label: 'Glance', hint: 'Four huge corners, for very small movements.' },
  { value: 'switch', label: 'Switch scanning', hint: 'Tiles light up in turn. Press the switch (space bar).' },
]
const TRIGGERS: ChoiceOption<EmergencyTrigger>[] = [
  { value: 'lookUp', label: 'Look up and hold', hint: 'Two seconds above the top of the screen. Safe while sleeping.' },
  { value: 'eyesClosed', label: 'Eyes closed', hint: 'Three seconds with both eyes shut. Can fire if they fall asleep.' },
  { value: 'off', label: 'Off', hint: 'Only the Call for help tile.' },
]
/**
 * Only installed packs that pass validation are offered (language-packs spec, R3.2): a pack
 * missing required text, or with an empty emergency sentence or title, must never reach a
 * caregiver as a choice. Built from the registry rather than hardcoded, so a new pack becomes
 * selectable the moment it is registered, with no change to this file (R5.1).
 */
function availableLanguages(): ChoiceOption<Language>[] {
  return installedLanguageCodes()
    .filter((code) => validatePack(packFor(code), PHRASE_IDS, QUICK_NEED_IDS).length === 0)
    .map((code) => ({ value: code, label: packFor(code).displayName, lang: code === 'en' ? undefined : code }))
}
const seconds = (v: number): string => `${v.toFixed(1)} s`
/** The speaking speed in words, then the number (R16.4). */
export function speedWords(rate: number): string {
  const word = rate < 0.85 ? 'Slow' : rate <= 1.15 ? 'Normal' : 'Fast'
  return `${word} ${rate.toFixed(2)}x`
}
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
function Section({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="settings-section" aria-label={title}>
      <SectionHeader>{title}</SectionHeader>
      {children}
    </section>
  )
}
/**
 * The caregiver's settings (R16, design.md section 5.11): a full screen dialog with a sticky header,
 * six sections and Leave. Every control is at least 120 px; the text fields are 64 px and keyboard
 * only. Every change goes to the profile store through `settingsStore` and `updateSpeaker`.
 */
export function SettingsPanel({ open, onClose, onRecalibrate, onExit }: SettingsPanelProps): React.JSX.Element | null {
  const settings = useSettings()
  const speaker = useSpeaker()
  const storageMode = useProfileStorageMode()
  // The list fields keep what is being typed, then save the parsed list (a trailing comma is not eaten).
  const people = useListDraft(speaker.people, ', ', (list) => updateSpeaker({ people: list }))
  const likes = useListDraft(speaker.likes, ', ', (list) => updateSpeaker({ likes: list }))
  const phrases = useListDraft(speaker.usualPhrases, '\n', (list) => updateSpeaker({ usualPhrases: list }))
  const voices = useVoices()
  const panelRef = useRef<HTMLDivElement>(null)
  const [testingAlarm, setTestingAlarm] = useState(false)
  useFocusTrap(panelRef, open, onClose)
  useEffect(() => {
    if (open) panelRef.current?.focus()
  }, [open])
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
  const voiceItems = langVoices.length > 0 ? [{ id: '', label: 'Best available' }, ...langVoices.map((v) => ({ id: v.voiceURI, label: v.name }))] : []
  return (
    <div className="settings-scrim" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="wood settings-dialog text-parchment outline-none"
      >
        <header className="settings-head">
          <div>
            <h2 id="settings-title" className="engraved t-display-lg">
              Settings
            </h2>
            <p className="t-body text-parchment-muted">{SETTINGS_LINE}</p>
          </div>
          <button type="button" onClick={onClose} className="plate-btn brass is-narrow">
            Done
          </button>
        </header>
        <div className="settings-body" tabIndex={0} aria-label="Settings">
          <div className="settings-column">
            {storageMode === 'memory' && (
              <p role="status" data-storage-notice className="panel-alert t-body text-ember mt-3">
                {STORAGE_BLOCKED_TEXT}
              </p>
            )}
            <Section title="How to choose">
              <ChoiceGroup label="How to choose" value={settings.mode} options={MODES} onChange={(mode) => settingsStore.set({ mode })} />
              <StepSlider
                label="Dwell time"
                value={settings.dwellMs / 1000}
                min={MIN_DWELL_MS / 1000}
                max={MAX_DWELL_MS / 1000}
                step={0.1}
                format={seconds}
                onChange={(v) => settingsStore.set({ dwellMs: Math.round(v * 1000) })}
              />
              <StepSlider
                label="Scanning speed"
                value={settings.scanMs / 1000}
                min={MIN_SCAN_MS / 1000}
                max={MAX_SCAN_MS / 1000}
                step={0.1}
                format={(v) => `${seconds(v)} per tile`}
                onChange={(v) => settingsStore.set({ scanMs: Math.round(v * 1000) })}
              />
              <SwitchRow label="Soft chime on each choice" checked={settings.chime} onChange={(chime) => settingsStore.set({ chime })} />
            </Section>
            <Section title="Voice">
              <ChoiceGroup label="Language" value={settings.language} options={availableLanguages()} onChange={(language) => settingsStore.set({ language, voiceURI: null })} />
              <StepPicker
                label="Voice"
                items={voiceItems}
                value={settings.voiceURI ?? ''}
                onChange={(id) => settingsStore.set({ voiceURI: id || null })}
                emptyMessage="No voice for this language in this browser. Chrome and Edge include Hindi voices."
              />
              <StepSlider
                label="Speaking speed"
                value={settings.speechRate}
                min={0.6}
                max={1.4}
                step={0.05}
                format={speedWords}
                onChange={(speechRate) => settingsStore.set({ speechRate })}
              />
              <button
                type="button"
                onClick={() =>
                  void speak(settings.language === 'hi' ? 'नमस्ते, मैं प्लांशेट हूँ।' : 'Hello, this is my voice.', {
                    language: settings.language,
                    voiceURI: settings.voiceURI,
                    rate: settings.speechRate,
                  })
                }
                className="plate-btn brass is-narrow self-start"
              >
                Test voice
              </button>
            </Section>
            <Section title="Listening and replies">
              <SwitchRow label="Listen to the conversation" hint="Uses the browser's speech recognition." checked={settings.listening} onChange={(listening) => settingsStore.set({ listening })} />
              <SwitchRow
                label="Smart replies"
                hint="Sends only the words of the conversation (never video) to suggest replies. Off means fully offline."
                checked={settings.cloudSuggestions}
                onChange={(cloudSuggestions) => settingsStore.set({ cloudSuggestions })}
              />
            </Section>
            <Section title="Emergency signal">
              <ChoiceGroup label="Emergency signal" value={settings.emergencyTrigger} options={TRIGGERS} onChange={(emergencyTrigger) => settingsStore.set({ emergencyTrigger })} />
              <button type="button" onClick={() => setTestingAlarm(true)} disabled={testingAlarm} className="plate-btn brass self-start" style={{ minWidth: 320 }}>
                {testingAlarm ? 'Playing...' : 'Test the alarm sound'}
              </button>
            </Section>
            <Section title="About the speaker">
              <p className="t-body text-parchment-muted">These make suggestions sound like them. Stored only on this device.</p>
              <label className="ctl-field-label">
                Name
                <input value={speaker.name} onChange={(e) => updateSpeaker({ name: e.target.value })} className="ctl-field" placeholder="Ravi" />
              </label>
              <label className="ctl-field-label">
                People in their life
                <input value={people.text} onChange={(e) => people.onChange(e.target.value)} onBlur={people.onBlur} className="ctl-field" placeholder="Asha (daughter), Dr Mehta, Sunil (friend)" />
              </label>
              <label className="ctl-field-label">
                Things they love
                <input value={likes.text} onChange={(e) => likes.onChange(e.target.value)} onBlur={likes.onBlur} className="ctl-field" placeholder="cricket, masala chai, old Kishore Kumar songs" />
              </label>
              <label className="ctl-field-label">
                Things they often say (one per line)
                <textarea value={phrases.text} onChange={(e) => phrases.onChange(e.target.value)} onBlur={phrases.onBlur} rows={4} className="ctl-field" placeholder={'Put the cricket on!\nWhere is Asha?'} />
              </label>
            </Section>
            <Section title="Camera and tracking">
              {onRecalibrate && (
                <button type="button" onClick={onRecalibrate} className="plate-btn brass self-start" style={{ minWidth: 320 }}>
                  Calibrate again
                </button>
              )}
              <SwitchRow label="Show tracking numbers" hint="Frames per second, head angles and blink scores. Also the D key." checked={settings.debug} onChange={(debug) => settingsStore.set({ debug })} />
            </Section>
            <Section title="Leave">
              <button type="button" onClick={onExit} className="plate-btn plaque w-full">
                Stop the camera and go back to the start
              </button>
            </Section>
          </div>
        </div>
      </div>
    </div>
  )
}
