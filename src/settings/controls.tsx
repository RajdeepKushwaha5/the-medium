/**
 * controls.tsx
 * The settings controls (board-ui design.md section 5.11, R16.3). Each is at least 120 px in its
 * smaller dimension and works with a mouse, a keyboard and a single switch (Space and Enter).
 * None carries `data-tile-id`, so the head pointer never chooses one: settings are for the caregiver.
 * Text fields are the one exception to the 120 px rule (R16.6) and are styled in theme.css as `.ctl-field`.
 */
import { useRef, type KeyboardEvent, type ReactNode } from 'react'
/** A heading and a brass rule that start a group of settings. */
export function SectionHeader({ id, children }: { id?: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="ctl-section-head">
      <h3 id={id} className="t-eyebrow text-brass-400">
        {children}
      </h3>
    </div>
  )
}
interface ChoiceCardProps {
  label: string
  hint?: string
  selected: boolean
  /** Only the selected card (or the first, when none is) is in the tab order. */
  tabbable: boolean
  onSelect: () => void
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void
  lang?: string
}
/** One radio choice, drawn as a full width card. The selected one says "Selected" in words. */
export function ChoiceCard({ label, hint, selected, tabbable, onSelect, onKeyDown, lang }: ChoiceCardProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={tabbable ? 0 : -1}
      lang={lang}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={`ctl-card min-h-[120px]${selected ? ' is-selected' : ''}`}
    >
      <span aria-hidden className="ctl-radio" />
      <span className="ctl-card-text">
        <span className="ctl-card-label">{label}</span>
        {hint && <span className="ctl-card-hint">{hint}</span>}
      </span>
      {selected && <span className="ctl-selected-word">Selected</span>}
    </button>
  )
}
export interface ChoiceOption<T extends string> {
  value: T
  label: string
  hint?: string
  lang?: string
}
interface ChoiceGroupProps<T extends string> {
  /** The accessible name of the group. */
  label: string
  value: T
  options: ChoiceOption<T>[]
  onChange: (value: T) => void
}
/** A group of choice cards with radio semantics. Arrow keys move the choice and wrap at the ends. */
export function ChoiceGroup<T extends string>({ label, value, options, onChange }: ChoiceGroupProps<T>): React.JSX.Element {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value))
  function move(from: number, step: number): void {
    const next = (from + step + options.length) % options.length
    const option = options[next]
    if (!option) return
    onChange(option.value)
    refs.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={label} className="ctl-group">
      {options.map((o, i) => (
        <span key={o.value} ref={(el) => { refs.current[i] = (el?.firstElementChild as HTMLButtonElement | null) ?? null }} className="contents">
          <ChoiceCard
            label={o.label}
            hint={o.hint}
            lang={o.lang}
            selected={o.value === value}
            tabbable={i === selectedIndex}
            onSelect={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                e.preventDefault()
                move(i, 1)
              } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                e.preventDefault()
                move(i, -1)
              }
            }}
          />
        </span>
      ))}
    </div>
  )
}
interface SwitchRowProps {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
}
/** A full row button with a switch on the right and the word On or Off beside it. */
export function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps): React.JSX.Element {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="ctl-card min-h-[120px] justify-between">
      <span className="ctl-card-text">
        <span className="ctl-card-label">{label}</span>
        {hint && <span className="ctl-card-hint">{hint}</span>}
      </span>
      <span className="ctl-switch-word" data-switch-word>
        {checked ? 'On' : 'Off'}
      </span>
      <span aria-hidden className={`ctl-track ${checked ? 'is-on' : 'is-off'}`}>
        <span className="ctl-knob" />
      </span>
    </button>
  )
}
interface StepSliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  /** The value in words, such as "1.0 s" or "Fast" (R16.4). */
  format: (value: number) => string
}
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
/** `[ - ] track [ + ]` with the value in words. The step buttons are 120 by 120 and the track is 120 tall. */
export function StepSlider({ label, value, min, max, step, onChange, format }: StepSliderProps): React.JSX.Element {
  // Round to the step's precision, so 0.1 + 0.2 style sums do not show up in the value.
  const decimals = (String(step).split('.')[1] ?? '').length
  const round = (v: number): number => Number(v.toFixed(decimals))
  const set = (v: number): void => onChange(round(clamp(v, min, max)))
  return (
    <div role="group" aria-label={label} className="ctl-step-group">
      <div className="ctl-card-label mb-1">{label}</div>
      <div className="ctl-step">
        <button type="button" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => set(value - step)} className="ctl-step-btn brass min-h-[120px] min-w-[120px]">
          −
        </button>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={format(value)}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => set(Number(e.target.value))}
          className="ctl-range"
        />
        <button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => set(value + step)} className="ctl-step-btn brass min-h-[120px] min-w-[120px]">
          +
        </button>
        <span className="ctl-value" data-step-value>
          {format(value)}
        </span>
      </div>
    </div>
  )
}
export interface PickerItem {
  id: string
  label: string
}
interface StepPickerProps {
  label: string
  items: PickerItem[]
  value: string
  onChange: (id: string) => void
  /** Shown instead of the picker when `items` is empty. */
  emptyMessage: string
}
/** `[ Previous ] name [ Next ]`. It wraps at both ends. */
export function StepPicker({ label, items, value, onChange, emptyMessage }: StepPickerProps): React.JSX.Element {
  if (items.length === 0) {
    return (
      <div role="group" aria-label={label} className="panel-alert t-body text-ember min-h-[120px]">
        {emptyMessage}
      </div>
    )
  }
  const index = Math.max(0, items.findIndex((i) => i.id === value))
  const go = (step: number): void => {
    const next = items[(index + step + items.length) % items.length]
    if (next) onChange(next.id)
  }
  return (
    <div role="group" aria-label={label} className="ctl-picker">
      <button type="button" onClick={() => go(-1)} className="plate-btn brass is-narrow" style={{ minWidth: 160 }}>
        Previous
      </button>
      <span className="ctl-picker-name" aria-live="polite" data-picker-name>
        {items[index]?.label}
      </span>
      <button type="button" onClick={() => go(1)} className="plate-btn brass is-narrow" style={{ minWidth: 160 }}>
        Next
      </button>
    </div>
  )
}
