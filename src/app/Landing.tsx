import { useEffect, useState } from 'react'

interface LandingProps {
  onStartCamera: () => void
  onStartMouse: () => void
}

export function Landing({ onStartCamera, onStartMouse }: LandingProps) {
  return (
    <div className="wood min-h-dvh overflow-x-hidden text-parchment">
      <Hero onStartCamera={onStartCamera} onStartMouse={onStartMouse} />
      <Gap />
      <HowItWorks />
      <HardCases />
      <Privacy onStartCamera={onStartCamera} onStartMouse={onStartMouse} />
      <footer className="border-t border-brass-700/40 px-6 py-8 text-center text-sm text-parchment/60">
        Planchette is a free communication aid, not a medical device. Made with care for the people who wait the longest to be heard.
      </footer>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

function Hero({ onStartCamera, onStartMouse }: LandingProps) {
  return (
    <section className="relative mx-auto grid min-h-dvh max-w-7xl items-center gap-10 px-6 py-12 lg:grid-cols-[1.1fr_1fr] lg:px-10">
      <div className="rise">
        <p className="text-sm font-bold uppercase tracking-[0.28em] text-brass-500">A free talking board</p>
        <h1 className="engraved mt-5 text-[clamp(2.1rem,3.9vw,3.5rem)] leading-[1.1]">
          For everyone who can no longer speak.
        </h1>
        <p className="mt-6 max-w-xl text-[clamp(1.05rem,1.5vw,1.3rem)] leading-relaxed text-parchment/85">
          Planchette turns small head movements and blinks into whole sentences, spoken aloud. It listens to the conversation,
          suggests replies in the speaker's own words, and runs on any laptop webcam, in the browser, for free.
        </p>
        <div className="mt-9 flex flex-wrap gap-4">
          <button type="button" onClick={onStartCamera} className="rounded-2xl border border-brass-300 bg-gradient-to-b from-brass-300 to-brass-500 px-7 py-4 text-lg font-bold text-wood-900 shadow-[0_10px_40px_-10px_rgb(255_200_110/0.7)]">
            Start with the camera
          </button>
          <button type="button" onClick={onStartMouse} className="plaque rounded-2xl px-7 py-4 text-lg font-bold text-brass-300">
            Try it with a mouse
          </button>
        </div>
        <p className="mt-4 text-sm text-parchment/60">Video never leaves your device. Works best in Chrome or Edge.</p>
      </div>
      <div className="relative mx-auto w-full max-w-[560px]">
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

function letterPoint(letter: string): { x: number; y: number } {
  const i = ALPHABET.indexOf(letter)
  const angle = (i / ALPHABET.length) * Math.PI * 2 - Math.PI / 2
  return { x: C + Math.cos(angle) * RING_R, y: C + Math.sin(angle) * RING_R }
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = (): void => setReduced(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return reduced
}

function TalkingDial() {
  const reduced = usePrefersReducedMotion()
  const [wordIndex, setWordIndex] = useState(0)
  const [letterIndex, setLetterIndex] = useState(-1)
  const word = WORDS[wordIndex % WORDS.length] ?? 'HELLO'

  useEffect(() => {
    if (reduced) return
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

  const target = letterIndex >= 0 ? letterPoint(word[letterIndex] ?? 'A') : { x: C, y: C + 30 }
  const spelled = reduced ? word : word.slice(0, letterIndex + 1)
  const active = letterIndex >= 0 ? word[letterIndex] : null

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]" role="img" aria-label={`A talking board spelling the word ${word}`}>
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
      <circle cx={C} cy={C} r={170} fill="none" stroke="#c9963b" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="2 6" />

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
            style={{ transition: 'all 300ms ease-out', filter: lit ? 'drop-shadow(0 0 10px rgba(255,210,122,0.9))' : 'none' }}
          >
            {l}
          </text>
        )
      })}

      {/* The word so far, engraved in the centre */}
      <text x={C} y={C - 26} textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="15" letterSpacing="5" fill="#c9963b">
        IT SPELLS
      </text>
      <text x={C} y={C + 16} textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight={700} fontSize="44" letterSpacing="8" fill="#fbe7b4">
        {spelled || ' '}
      </text>

      {/* The planchette glides to each letter; its glass window sits over it. */}
      <g style={{ transform: `translate(${target.x - 46}px, ${target.y - 56}px)`, transition: reduced ? 'none' : `transform ${STEP_MS * 0.8}ms cubic-bezier(0.45, 0, 0.2, 1)` }}>
        <circle cx="46" cy="56" r="50" fill="#ffd27a" opacity="0.16" />
        <path d="M46 4 C 58 22, 86 40, 86 66 C 86 92, 64 104, 46 92 C 28 104, 6 92, 6 66 C 6 40, 34 22, 46 4 Z" fill="url(#dial-wood)" stroke="#e2b85c" strokeWidth="2.5" opacity="0.94" />
        <circle cx="46" cy="56" r="17" fill="#120904" fillOpacity="0.35" stroke="#c9963b" strokeWidth="3" />
        <circle cx="46" cy="96" r="3" fill="#c9963b" />
        <circle cx="16" cy="80" r="3" fill="#c9963b" />
        <circle cx="76" cy="80" r="3" fill="#c9963b" />
      </g>
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-bold uppercase tracking-[0.28em] text-brass-500">{eyebrow}</p>
      <h2 className="engraved mt-4 text-[clamp(1.8rem,3.6vw,3rem)] leading-tight">{title}</h2>
    </div>
  )
}

function Gap() {
  const stats = [
    { big: 'Rs 25,000 to 2,00,000+', small: 'what an eye gaze communication device costs in India. Most families never get one.' },
    { big: '8 to 10', small: 'words a minute, typing letter by letter with your eyes.' },
    { big: '150', small: 'words a minute in an ordinary conversation. The gap is where people get left out.' },
  ]
  return (
    <section className="px-6 py-24">
      <SectionTitle eyebrow="The gap" title="Speaking should not cost a year's wages." />
      <div className="mx-auto mt-14 grid max-w-6xl gap-5 md:grid-cols-3">
        {stats.map((s) => (
          <div key={s.big} className="plaque rounded-3xl p-8">
            <div className="engraved text-[clamp(1.7rem,2.6vw,2.4rem)]">{s.big}</div>
            <p className="mt-3 text-lg leading-relaxed text-parchment/80">{s.small}</p>
          </div>
        ))}
      </div>
      <p className="mx-auto mt-10 max-w-3xl text-center text-parchment/75">
        Research points to the fix: suggesting whole replies from the conversation made an eye gaze user with ALS 61% faster
        (Google SpeakFaster, Nature Communications). Planchette brings that idea to any webcam.
      </p>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    { n: 'I', title: 'Calibrate', body: 'Follow a glowing dot to five points. Thirty seconds, and Planchette knows how far you can comfortably move.' },
    { n: 'II', title: 'Point', body: 'Small head movements glide the planchette across the board. Steady when you are still, quick when you move.' },
    { n: 'III', title: 'Choose', body: 'Rest on a tile, give a long blink, glance at a corner, or press a single switch. Whatever your body allows.' },
    { n: 'IV', title: 'Speak', body: 'Planchette hears the question and offers four replies in your own words. Choose one and it is spoken aloud.' },
  ]
  return (
    <section className="px-6 py-24">
      <SectionTitle eyebrow="How it works" title="A pointer, a board, and your own voice." />
      <ol className="mx-auto mt-14 grid max-w-6xl gap-5 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <li key={s.n} className="plaque rounded-3xl p-7">
            <div className="engraved text-3xl text-brass-500">{s.n}</div>
            <h3 className="engraved mt-3 text-2xl">{s.title}</h3>
            <p className="mt-3 leading-relaxed text-parchment/80">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function HardCases() {
  const cases = [
    { title: 'Drooping eyelids', body: 'Blink detection learns each person\'s own open eye, so ALS eyelid droop is not read as a closed eye.' },
    { title: 'Tremor and breathing', body: 'An adaptive filter and a small dead band keep the pointer calm without making it lag.' },
    { title: 'Falling asleep', body: 'The emergency signal is "look up and hold", so closing your eyes at night never raises a false alarm.' },
    { title: 'Leaving the frame', body: 'If the face is lost, the pointer pauses and says so. Nothing is ever selected by accident.' },
    { title: 'No internet', body: 'Suggestions fall back to an offline phrase bank, and the alarm needs no network at all.' },
    { title: 'Hindi', body: 'Every built in phrase speaks English or Hindi, and the conversation can be heard in either.' },
  ]
  return (
    <section className="px-6 py-24">
      <SectionTitle eyebrow="Built for real life" title="Designed for the hard cases, not the demo." />
      <div className="mx-auto mt-14 grid max-w-6xl gap-5 md:grid-cols-2 lg:grid-cols-3">
        {cases.map((c) => (
          <div key={c.title} className="rounded-3xl border border-brass-700/50 bg-wood-800/60 p-7">
            <h3 className="engraved text-xl">{c.title}</h3>
            <p className="mt-3 leading-relaxed text-parchment/80">{c.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Privacy({ onStartCamera, onStartMouse }: LandingProps) {
  return (
    <section className="px-6 py-24">
      <div className="plaque mx-auto max-w-4xl rounded-[2rem] px-8 py-14 text-center">
        <SectionTitle eyebrow="Private by design" title="Your face never leaves the room." />
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-parchment/85">
          Face tracking runs inside your browser. No video, no images, no face data are ever uploaded. Only the words of the
          conversation are sent to suggest replies, and one switch turns that off for a fully offline board. No accounts, no
          tracking, no cost.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-4">
          <button type="button" onClick={onStartCamera} className="rounded-2xl border border-brass-300 bg-gradient-to-b from-brass-300 to-brass-500 px-7 py-4 text-lg font-bold text-wood-900">
            Start with the camera
          </button>
          <button type="button" onClick={onStartMouse} className="rounded-2xl border border-brass-500 px-7 py-4 text-lg font-bold text-brass-300">
            Try it with a mouse
          </button>
        </div>
      </div>
    </section>
  )
}
