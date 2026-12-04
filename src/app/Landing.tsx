import { useEffect, useRef, useState } from 'react'
import { PlanchetteGlyph } from '@/board/PlanchetteGlyph.tsx'
import { LANDING_FACTS, shownFacts, type LandingFact } from './landingFacts.ts'

/**
 * Landing page (board-ui R5, design.md section 5.8).
 *
 * The first viewport holds what The Medium is, who it is for, a privacy line, the talking dial and
 * exactly one Start button. The mouse path is offered on the camera screen, not here (R5.3).
 * Below the fold: the figures from landingFacts.ts, each with its source link (R5.5), how it
 * works, private by design, and the footer. No second start button.
 */

export const START_SUB_LABEL = 'Uses your camera. Video never leaves this device.'
export const PRIVACY_LINE = 'Face tracking runs in this browser. No video is recorded or uploaded.'
export const NOT_MEDICAL = 'The Medium is a free communication aid, not a medical device.'

const ROLES = [
  { who: 'For the speaker', what: 'chooses with small head movements or blinks.' },
  { who: 'For the partner', what: 'sees the words and hears the reply.' },
  { who: 'For the caregiver', what: 'sets it up in a few minutes.' },
] as const

export const TOUR_LABEL = 'Try it in 60 seconds, no camera needed'

interface LandingProps {
  onStart: () => void
  /** Opens the judge tour (board-ui "Try it in 60 seconds"). Optional only for older tests. */
  onTryTour?: () => void
  /** The figures to show. Defaults to the verified list; tests pass their own. */
  facts?: readonly LandingFact[]
}

export function Landing({ onStart, onTryTour, facts = LANDING_FACTS }: LandingProps): React.JSX.Element {
  return (
    <div className="wood landing text-parchment">
      <main>
        <Hero onStart={onStart} onTryTour={onTryTour} />
        <Gap facts={shownFacts(facts)} />
        <HowItWorks />
        <Privacy />
      </main>
      <footer className="landing-footer">
        <p className="t-body text-parchment-muted">{NOT_MEDICAL}</p>
      </footer>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hero (first viewport)
// ---------------------------------------------------------------------------

function Hero({ onStart, onTryTour }: { onStart: () => void; onTryTour?: () => void }): React.JSX.Element {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <header>
        <p className="engraved t-display-md">The Medium</p>
      </header>
      <div className="landing-text">
        <p className="t-eyebrow text-brass-400">It listens, and answers for you</p>
        <h1 id="landing-title" className="engraved t-display-xl">
          For everyone who can no longer speak.
        </h1>
        <p className="t-body">The Medium turns small head movements and blinks into whole sentences, spoken aloud.</p>
        <ul className="landing-roles t-body" aria-label="Who it is for">
          {ROLES.map((r) => (
            <li key={r.who}>
              <strong className="text-brass-300">{r.who}:</strong> {r.what}
            </li>
          ))}
        </ul>
        <div className="landing-start-row">
          <button type="button" onClick={onStart} className="plate-btn brass landing-start">
            <span className="engraved t-display-md">Start</span>
            <span className="t-caption">{START_SUB_LABEL}</span>
          </button>
          <p className="t-body max-w-sm text-parchment-muted">{PRIVACY_LINE}</p>
        </div>
        {onTryTour && (
          <button type="button" onClick={onTryTour} className="dial-replay t-body landing-tour-link">
            {TOUR_LABEL}
          </button>
        )}
      </div>
      <div className="landing-dial">
        <TalkingDial />
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// The talking dial: a brass alphabet ring the planchette glides over, spelling HELLO once on
// load, then once more, then resting for good (board-ui R5.6, design.md section 7 rows 17-18).
// ---------------------------------------------------------------------------

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const WORD = 'HELLO'
const SIZE = 560
const C = SIZE / 2
const RING_R = 212
const REST_POINT = { x: C, y: C + 30 }

/** Timing for one play of the word (design.md section 7 row 17). */
const START_DELAY_MS = 1000
const GLIDE_MS = 500
const DWELL_MS = 600
const RETURN_MS = 500
/** After the first automatic play rests, it plays once more after this long, then stops for good
 * (WCAG 2.2.2: no motion longer than 5 s without a way to stop it). Replay always plays again. */
const REPLAY_GAP_MS = 6000
const AUTO_PLAYS = 2

export const DIAL_LABEL = 'A talking board: a ring of brass letters with a planchette spelling a word.'
export const SPELLING_LABEL = 'The planchette spells hello'

function letterPoint(letter: string): { x: number; y: number } {
  const i = ALPHABET.indexOf(letter)
  const angle = (i / ALPHABET.length) * Math.PI * 2 - Math.PI / 2
  return { x: C + Math.cos(angle) * RING_R, y: C + Math.sin(angle) * RING_R }
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_QUERY).matches)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia(REDUCED_QUERY)
    const update = (): void => setReduced(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return reduced
}

type Phase = 'resting' | 'gliding' | 'dwelling'

interface DialState {
  /** Index of the letter the planchette is at or heading to, -1 while resting at centre. */
  letterIndex: number
  phase: Phase
  /** 0 to 1, how much of the dwell on the current letter has filled. */
  dwellProgress: number
  /** The letters confirmed so far, built up as each dwell completes. */
  spelled: string
  /** True once the whole word has been spelled and its glow should show. */
  wordGlow: boolean
  /** True while a play is running, so Replay is disabled until it rests. */
  playing: boolean
}

const RESTING_STATE: DialState = { letterIndex: -1, phase: 'resting', dwellProgress: 0, spelled: '', wordGlow: false, playing: false }
const REDUCED_STATE: DialState = { letterIndex: WORD.length - 1, phase: 'resting', dwellProgress: 1, spelled: WORD, wordGlow: true, playing: false }

/**
 * Runs one play of the sequence: after a short pause, glide to each letter of WORD in turn,
 * dwelling on it while the ring fills, then return to the centre. Calls `onDone` once, after the
 * return finishes. All timers are cleared on cleanup, so unmounting or restarting mid-sequence
 * leaves nothing running.
 */
/** The dwell ring is driven in fixed steps, not wall clock time, so it is exact under fake timers. */
const DWELL_STEPS = 12
const DWELL_STEP_MS = DWELL_MS / DWELL_STEPS

function runSequence(setState: (s: DialState) => void, onDone: () => void): () => void {
  const timers: number[] = []
  const after = (ms: number, fn: () => void): void => {
    timers.push(window.setTimeout(fn, ms))
  }

  const dwellOn = (letterIndex: number, spelledSoFar: string): void => {
    setState({ letterIndex, phase: 'dwelling', dwellProgress: 0, spelled: spelledSoFar, wordGlow: false, playing: true })
    const tick = (step: number): void => {
      const t = step / DWELL_STEPS
      setState({ letterIndex, phase: 'dwelling', dwellProgress: t, spelled: spelledSoFar, wordGlow: false, playing: true })
      if (step < DWELL_STEPS) {
        after(DWELL_STEP_MS, () => tick(step + 1))
        return
      }
      const confirmed = spelledSoFar + WORD[letterIndex]
      if (letterIndex < WORD.length - 1) {
        setState({ letterIndex, phase: 'dwelling', dwellProgress: 1, spelled: confirmed, wordGlow: false, playing: true })
        glideTo(letterIndex + 1, confirmed)
      } else {
        setState({ letterIndex, phase: 'dwelling', dwellProgress: 1, spelled: confirmed, wordGlow: true, playing: true })
        after(RETURN_MS, () => {
          setState({ ...RESTING_STATE, spelled: confirmed, wordGlow: true })
          onDone()
        })
      }
    }
    tick(0)
  }

  const glideTo = (letterIndex: number, spelledSoFar: string): void => {
    setState({ letterIndex, phase: 'gliding', dwellProgress: 0, spelled: spelledSoFar, wordGlow: false, playing: true })
    after(GLIDE_MS, () => dwellOn(letterIndex, spelledSoFar))
  }

  setState({ ...RESTING_STATE, playing: true })
  after(START_DELAY_MS, () => glideTo(0, ''))

  return () => {
    for (const t of timers) window.clearTimeout(t)
  }
}

function TalkingDial(): React.JSX.Element {
  const reduced = usePrefersReducedMotion()
  const [state, setState] = useState<DialState>(reduced ? REDUCED_STATE : RESTING_STATE)
  // Bumped to start a play: on mount, 6 s after the first automatic play rests, and on Replay.
  const [playKey, setPlayKey] = useState(0)
  const autoPlaysRef = useRef(0)
  const gapTimerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    // R5.6: with reduced motion the word is already spelled and the planchette rests. No timers.
    if (reduced) {
      setState(REDUCED_STATE)
      return undefined
    }
    return runSequence(setState, () => {
      if (autoPlaysRef.current >= AUTO_PLAYS) return
      autoPlaysRef.current += 1
      if (autoPlaysRef.current < AUTO_PLAYS) {
        gapTimerRef.current = window.setTimeout(() => setPlayKey((k) => k + 1), REPLAY_GAP_MS)
      }
    })
  }, [reduced, playKey])

  useEffect(
    () => () => {
      if (gapTimerRef.current !== undefined) window.clearTimeout(gapTimerRef.current)
    },
    [],
  )

  const replay = (): void => {
    if (gapTimerRef.current !== undefined) window.clearTimeout(gapTimerRef.current)
    autoPlaysRef.current = AUTO_PLAYS // a manual replay does not schedule another automatic play
    setPlayKey((k) => k + 1)
  }

  const target = state.phase === 'resting' ? REST_POINT : letterPoint(WORD[state.letterIndex] ?? 'A')
  const active = state.phase === 'dwelling' ? WORD[state.letterIndex] : null
  const spelledDisplay = state.spelled || ' '
  const canReplay = reduced || !state.playing

  return (
    <div>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]" role="img" aria-label={DIAL_LABEL} data-dial>
        <defs>
          <radialGradient id="dial-face" cx="0.5" cy="0.42" r="0.62">
            <stop offset="0" stopColor="#4d321b" />
            <stop offset="0.7" stopColor="#2a190c" />
            <stop offset="1" stopColor="#140b05" />
          </radialGradient>
          <radialGradient id="dial-candle" cx="0.5" cy="0.15" r="0.7">
            <stop offset="0" stopColor="#ffcf80" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ffcf80" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="dial-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fbe7b4" />
            <stop offset="0.5" stopColor="#c9963b" />
            <stop offset="1" stopColor="#7a5a22" />
          </linearGradient>
        </defs>

        <circle cx={C} cy={C} r={268} fill="url(#dial-face)" stroke="url(#dial-brass)" strokeWidth="6" />
        <circle cx={C} cy={C} r={268} fill="url(#dial-candle)" className="candle-glow" />
        <circle cx={C} cy={C} r={246} fill="none" stroke="#c9963b" strokeOpacity="0.5" strokeWidth="1.5" />
        <circle cx={C} cy={C} r={178} fill="none" stroke="#c9963b" strokeOpacity="0.5" strokeWidth="1.5" />

        {ALPHABET.map((l) => {
          const p = letterPoint(l)
          const lit = l === active
          // A letter already confirmed in the word glows brass-200, same token as the word line below.
          const confirmed = !reduced && state.spelled.includes(l) && WORD.includes(l) && state.spelled.length > 0
          return (
            <text
              key={l}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="Cinzel, Georgia, serif"
              fontWeight={700}
              fontSize={lit ? 34 : 27}
              fill={lit || confirmed ? '#fbe7b4' : '#e2b85c'}
              style={{ transition: reduced ? 'none' : 'fill 300ms ease-out, font-size 300ms ease-out' }}
            >
              {l}
            </text>
          )
        })}

        {/* The planchette: resting, gliding between letters on an eased curve, or dwelling on one. */}
        <g
          aria-hidden="true"
          style={{
            transform: `translate(${target.x - 46}px, ${target.y - 56}px)`,
            transition: reduced ? 'none' : `transform ${GLIDE_MS}ms cubic-bezier(0.45, 0, 0.2, 1)`,
          }}
        >
          <PlanchetteGlyph idPrefix="dial-pl" ringProgress={reduced ? 0 : state.dwellProgress} />
        </g>
      </svg>

      {/* The word as it is spelled, engraved below the dial, with its own text alternative. */}
      <p className="dial-word engraved t-display-md" aria-label={SPELLING_LABEL} data-dial-word>
        <span aria-hidden="true" className={state.wordGlow ? 'dial-word-glow' : ''}>
          {spelledDisplay}
        </span>
      </p>
      <button type="button" onClick={replay} disabled={!canReplay} className="dial-replay t-body" data-dial-replay>
        Replay
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Below the fold
// ---------------------------------------------------------------------------

function SectionTitle({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <p className="t-eyebrow text-brass-400">{eyebrow}</p>
      <h2 id={id} className="engraved t-display-lg">
        {title}
      </h2>
    </div>
  )
}

/** Decorative "opens another site" arrow for the source links (design.md section 5.8). */
function ExternalArrow(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  )
}

/** R5.5: every figure comes from landingFacts.ts with its source link. No facts, no section. */
function Gap({ facts }: { facts: LandingFact[] }): React.JSX.Element | null {
  if (facts.length === 0) return null
  return (
    <section className="landing-section" aria-labelledby="gap-title">
      <SectionTitle id="gap-title" eyebrow="The gap" title="Talking should not have to wait." />
      <ul className={`landing-grid${facts.length >= 3 ? ' is-three' : ''}`}>
        {facts.map((f) => (
          <li key={f.id} className="landing-card plaque" data-fact={f.id}>
            <p id={`fact-${f.id}`} className="t-key-label">
              {f.text}
            </p>
            <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer" aria-describedby={`fact-${f.id}`} className="source-link brass mt-auto">
              <span>Source: {f.sourceLabel}</span>
              <ExternalArrow />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function HowItWorks(): React.JSX.Element {
  const steps = [
    { n: 'I', title: 'Calibrate', body: 'Follow a glowing dot to five points, and The Medium learns how far you can comfortably move.' },
    { n: 'II', title: 'Point', body: 'Small head movements glide the planchette across the board. Steady when you are still.' },
    { n: 'III', title: 'Choose', body: 'Rest on a tile, give a long blink, glance at a corner, or press a single switch.' },
    { n: 'IV', title: 'Speak', body: 'The Medium hears the question and offers four replies in your own words. The one you choose is spoken aloud.' },
  ]
  return (
    <section className="landing-section" aria-labelledby="how-title">
      <SectionTitle id="how-title" eyebrow="How it works" title="A pointer, a board, and your own voice." />
      <ol className="landing-grid is-four">
        {steps.map((s) => (
          <li key={s.n} className="landing-card plaque">
            <p aria-hidden className="engraved t-display-md text-brass-400">
              {s.n}
            </p>
            <h3 className="engraved t-display-md">{s.title}</h3>
            <p className="t-body text-parchment-muted">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Privacy(): React.JSX.Element {
  return (
    <section className="landing-section" aria-labelledby="privacy-title">
      <div className="landing-card plaque">
        <SectionTitle id="privacy-title" eyebrow="Private by design" title="Your face never leaves the room." />
        <p className="t-body">
          Face tracking runs inside your browser. No video, no images and no face data are ever uploaded. Only the words of the
          conversation are sent to suggest replies, and one switch turns that off for a fully offline board. No accounts, no
          tracking, no cost.
        </p>
      </div>
    </section>
  )
}
