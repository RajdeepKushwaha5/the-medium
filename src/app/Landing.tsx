import { useEffect, useState } from 'react'
import { LANDING_FACTS, shownFacts, type LandingFact } from './landingFacts.ts'

/**
 * Landing page (board-ui R5, design.md section 5.8).
 *
 * The first viewport holds what Planchette is, who it is for, a privacy line, the talking dial and
 * exactly one Start button. The mouse path is offered on the camera screen, not here (R5.3).
 * Below the fold: the figures from landingFacts.ts, each with its source link (R5.5), how it
 * works, private by design, and the footer. No second start button.
 */

export const START_SUB_LABEL = 'Uses your camera. Video never leaves this device.'
export const PRIVACY_LINE = 'Face tracking runs in this browser. No video is recorded or uploaded.'
export const NOT_MEDICAL = 'Planchette is a free communication aid, not a medical device.'

const ROLES = [
  { who: 'For the speaker', what: 'chooses with small head movements or blinks.' },
  { who: 'For the partner', what: 'sees the words and hears the reply.' },
  { who: 'For the caregiver', what: 'sets it up in a few minutes.' },
] as const

interface LandingProps {
  onStart: () => void
  /** The figures to show. Defaults to the verified list; tests pass their own. */
  facts?: readonly LandingFact[]
}

export function Landing({ onStart, facts = LANDING_FACTS }: LandingProps): React.JSX.Element {
  return (
    <div className="wood landing text-parchment">
      <main>
        <Hero onStart={onStart} />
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

function Hero({ onStart }: { onStart: () => void }): React.JSX.Element {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <header>
        <p className="engraved t-display-md">Planchette</p>
      </header>
      <div className="landing-text">
        <p className="t-eyebrow text-brass-400">A free talking board</p>
        <h1 id="landing-title" className="engraved t-display-xl">
          For everyone who can no longer speak.
        </h1>
        <p className="t-body">Planchette turns small head movements and blinks into whole sentences, spoken aloud.</p>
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
      </div>
      <div className="landing-dial">
        <TalkingDial />
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// The talking dial: an original brass alphabet ring the planchette glides over
// ---------------------------------------------------------------------------

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const WORDS = ['HELLO', 'WATER', 'THANKS', 'LOVE']
const SIZE = 560
const C = SIZE / 2
const RING_R = 212
const STEP_MS = 900

export const DIAL_LABEL = 'A talking board: a ring of brass letters with a planchette spelling a word.'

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

function TalkingDial(): React.JSX.Element {
  const reduced = usePrefersReducedMotion()
  const [wordIndex, setWordIndex] = useState(0)
  const [letterIndex, setLetterIndex] = useState(-1)
  const word = WORDS[wordIndex % WORDS.length] ?? 'HELLO'

  useEffect(() => {
    // R5.6: with reduced motion the word is spelled in full and the planchette rests. No timers.
    if (reduced) return undefined
    const timer = window.setTimeout(() => {
      if (letterIndex < word.length - 1) {
        setLetterIndex((i) => i + 1)
      } else {
        setLetterIndex(-1)
        setWordIndex((w) => w + 1)
      }
    }, letterIndex === word.length - 1 ? STEP_MS * 3 : STEP_MS)
    return () => window.clearTimeout(timer)
  }, [letterIndex, word, reduced])

  const moving = !reduced && letterIndex >= 0
  const target = moving ? letterPoint(word[letterIndex] ?? 'A') : { x: C, y: C + 30 }
  const spelled = reduced ? word : word.slice(0, letterIndex + 1)
  const active = moving ? word[letterIndex] : null

  return (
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
        <linearGradient id="dial-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b4524" />
          <stop offset="1" stopColor="#3a2312" />
        </linearGradient>
      </defs>

      <circle cx={C} cy={C} r={268} fill="url(#dial-face)" stroke="url(#dial-brass)" strokeWidth="6" />
      <circle cx={C} cy={C} r={268} fill="url(#dial-candle)" className="candle-glow" />
      <circle cx={C} cy={C} r={246} fill="none" stroke="#c9963b" strokeOpacity="0.5" strokeWidth="1.5" />
      <circle cx={C} cy={C} r={178} fill="none" stroke="#c9963b" strokeOpacity="0.5" strokeWidth="1.5" />

      {ALPHABET.map((l) => {
        const p = letterPoint(l)
        const lit = l === active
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
            fill={lit ? '#ffd27a' : '#e2b85c'}
            style={{ transition: reduced ? 'none' : 'fill 300ms ease-out, font-size 300ms ease-out' }}
          >
            {l}
          </text>
        )
      })}

      {/* The word so far, engraved in the centre. */}
      <text x={C} y={C - 26} textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="18" letterSpacing="5" fill="#e2b85c">
        IT SPELLS
      </text>
      <text x={C} y={C + 16} textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight={700} fontSize="44" letterSpacing="8" fill="#fbe7b4" data-dial-word>
        {spelled || ' '}
      </text>

      {/* The planchette glides to each letter; its glass window sits over it. */}
      <g style={{ transform: `translate(${target.x - 46}px, ${target.y - 56}px)`, transition: reduced ? 'none' : `transform ${STEP_MS * 0.8}ms cubic-bezier(0.45, 0, 0.2, 1)` }}>
        <circle cx="46" cy="56" r="50" fill="#ffd27a" opacity="0.16" />
        <path d="M46 4 C 58 22, 86 40, 86 66 C 86 92, 64 104, 46 92 C 28 104, 6 92, 6 66 C 6 40, 34 22, 46 4 Z" fill="url(#dial-wood)" stroke="#e2b85c" strokeWidth="2.5" opacity="0.94" />
        <circle cx="46" cy="56" r="17" fill="#120904" fillOpacity="0.35" stroke="#c9963b" strokeWidth="3" />
      </g>
    </svg>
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
    { n: 'I', title: 'Calibrate', body: 'Follow a glowing dot to five points, and Planchette learns how far you can comfortably move.' },
    { n: 'II', title: 'Point', body: 'Small head movements glide the planchette across the board. Steady when you are still.' },
    { n: 'III', title: 'Choose', body: 'Rest on a tile, give a long blink, glance at a corner, or press a single switch.' },
    { n: 'IV', title: 'Speak', body: 'Planchette hears the question and offers four replies in your own words. The one you choose is spoken aloud.' },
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
