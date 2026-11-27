import { useEffect, useState } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import { listOf, settingsStore, type Settings, type SpeakerDetails } from '@/settings/store.ts'
import { partnerListener, useListenState } from '@/voice/listen.ts'
import { PHRASES, QUICK_NEED_IDS, phraseText } from '@/suggest/phrases.ts'
import { completeWord, predictWords } from '@/suggest/predict.ts'
import type { Suggestion } from '@/suggest/ranking.ts'
import { Tile } from './Tile.tsx'
import { useConversation, type Conversation } from './useConversation.ts'

type Page = 'replies' | 'needs' | 'spell'

interface BoardProps {
  settings: Settings
  speaker: SpeakerDetails
  onOpenSettings: () => void
}

export function Board({ settings, speaker, onOpenSettings }: BoardProps) {
  const conv = useConversation(settings, speaker)
  const snap = useEngineSnapshot()
  const [page, setPage] = useState<Page>('replies')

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
  useEffect(() => engine.restartScan(), [page, settings.mode])

  const glance = snap.mode === 'glance'

  return (
    <div className={`wood flex h-dvh flex-col overflow-hidden ${snap.source === 'mouse' ? 'cursor-none' : ''}`}>
      <Header conv={conv} settings={settings} onOpenSettings={onOpenSettings} />
      {glance ? (
        <GlanceBoard conv={conv} language={settings.language} />
      ) : (
        <main className="flex min-h-0 flex-1 gap-4 px-5 pb-3">
          <section className="flex min-h-0 flex-1 flex-col">
            {page === 'replies' && <Replies conv={conv} language={settings.language} />}
            {page === 'needs' && <Needs conv={conv} language={settings.language} />}
            {page === 'spell' && <Spell conv={conv} speaker={speaker} />}
          </section>
          <Nav page={page} setPage={setPage} conv={conv} />
        </main>
      )}
      <HistoryStrip conv={conv} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Header: what the partner said, and the caregiver controls
// ---------------------------------------------------------------------------

function Header({ conv, settings, onOpenSettings }: { conv: Conversation; settings: Settings; onOpenSettings: () => void }) {
  const listen = useListenState()
  const [typed, setTyped] = useState('')

  function submit(): void {
    conv.partnerSaid(typed)
    setTyped('')
  }

  const micLabel = micStatus(listen.supported, settings.listening, listen.paused)

  return (
    <header className="flex items-start gap-5 px-5 pb-3 pt-4">
      <div className="hidden shrink-0 pt-1 lg:block">
        <div className="engraved text-lg">Planchette</div>
        <div className="mt-1 text-xs text-brass-500">a talking board</div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-brass-500">They said</div>
        <p
          lang={settings.language}
          aria-live="polite"
          className="mt-1 line-clamp-2 min-h-[2.6rem] text-[clamp(1.25rem,2.2vw,2rem)] leading-tight text-parchment"
        >
          {listen.interim ? <span className="italic text-parchment/70">{listen.interim}</span> : conv.heard || <span className="text-parchment/45">Waiting for someone to speak.</span>}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="mt-2 flex max-w-xl gap-2"
        >
          <label className="sr-only" htmlFor="typed-partner">Type what they said</label>
          <input
            id="typed-partner"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Or type what they said and press Enter"
            className="w-full rounded-lg border border-brass-700 bg-wood-950/70 px-3 py-1.5 text-sm text-parchment placeholder:text-parchment/40"
          />
        </form>
        {listen.error && <p className="mt-1 text-sm text-ember">{listen.error}</p>}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => settingsStore.set({ listening: !settings.listening })}
          disabled={!listen.supported}
          className="flex items-center gap-2 rounded-full border border-brass-700 bg-wood-800 px-3 py-2 text-sm text-parchment disabled:opacity-50"
          aria-pressed={settings.listening}
        >
          <span className={`size-2.5 rounded-full ${settings.listening && listen.active && !listen.paused ? 'bg-calm candle-glow' : 'bg-parchment/30'}`} />
          {micLabel}
        </button>
        <button
          type="button"
          onClick={() => settingsStore.set({ cloudSuggestions: !settings.cloudSuggestions })}
          className="rounded-full border border-brass-700 bg-wood-800 px-3 py-2 text-sm text-parchment"
          aria-pressed={settings.cloudSuggestions}
          title="Only text is sent. Video never leaves this device."
        >
          {settings.cloudSuggestions ? 'Smart replies: on' : 'Smart replies: off (offline)'}
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="rounded-full border border-brass-500 bg-wood-700 px-4 py-2 text-sm font-bold text-brass-300"
        >
          Settings
        </button>
      </div>
    </header>
  )
}

function micStatus(supported: boolean, wanted: boolean, paused: boolean): string {
  if (!supported) return 'Mic not available here'
  if (!wanted) return 'Not listening'
  if (paused) return 'Paused while speaking'
  return 'Listening'
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

function sourceNote(s: Suggestion): string | null {
  if (s.source === 'ai') return 'suggested'
  if (s.source === 'personal') return 'your words'
  return null
}

function Replies({ conv, language }: { conv: Conversation; language: Settings['language'] }) {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-4">
      {conv.suggestions.map((s, i) => (
        <Tile key={`${s.id}-${i}`} id={`reply-${i}`} onSelect={() => conv.say(s.text, s.id)} lang={language} className="rise">
          <span className="block text-[clamp(1.35rem,2.6vw,2.4rem)] font-bold leading-snug">{s.text}</span>
          {sourceNote(s) && <span className="mt-2 block text-xs uppercase tracking-[0.18em] text-brass-500">{sourceNote(s)}</span>}
        </Tile>
      ))}
      {conv.thinking && (
        <div className="pointer-events-none col-span-2 -mt-2 text-center text-sm text-brass-400 candle-glow">Finding replies in your voice...</div>
      )}
    </div>
  )
}

function Needs({ conv, language }: { conv: Conversation; language: Settings['language'] }) {
  const needs = QUICK_NEED_IDS.map((id) => PHRASES.find((p) => p.id === id)).filter((p) => p !== undefined)
  return (
    <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-3 gap-4">
      {needs.map((p) => (
        <Tile key={p.id} id={`need-${p.id}`} onSelect={() => conv.say(phraseText(p, language), p.id)} lang={language}>
          <span className="block text-[clamp(1.2rem,2.2vw,2rem)] font-bold leading-snug">{phraseText(p, language)}</span>
        </Tile>
      ))}
    </div>
  )
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

function Spell({ conv, speaker }: { conv: Conversation; speaker: SpeakerDetails }) {
  const [message, setMessage] = useState('')
  const personalWords = [...listOf(speaker.people), ...listOf(speaker.likes)]
    .flatMap((w) => w.split(/[\s()]+/))
    .filter((w) => w.length > 2)
  const predictions = predictWords(message, personalWords)

  const keys: { id: string; label: string; act: () => void; tone?: 'brass' | 'quiet' }[] = [
    ...LETTERS.map((l) => ({ id: `key-${l}`, label: l, act: () => setMessage((m) => m + l.toLowerCase()) })),
    { id: 'key-space', label: 'Space', act: () => setMessage((m) => (m.endsWith(' ') || !m ? m : `${m} `)), tone: 'quiet' as const },
    { id: 'key-q', label: '?', act: () => setMessage((m) => `${m.trimEnd()}? `), tone: 'quiet' as const },
    { id: 'key-del', label: 'Delete', act: () => setMessage((m) => m.slice(0, -1)), tone: 'quiet' as const },
    { id: 'key-clear', label: 'Clear', act: () => setMessage(''), tone: 'quiet' as const },
    { id: 'key-dot', label: '.', act: () => setMessage((m) => `${m.trimEnd()}. `), tone: 'quiet' as const },
    {
      id: 'key-speak',
      label: 'Speak',
      act: () => {
        conv.say(message)
        setMessage('')
      },
      tone: 'brass' as const,
    },
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="plaque flex min-h-[64px] items-center rounded-2xl px-5 text-[clamp(1.4rem,2.6vw,2.3rem)] font-bold tracking-wide" aria-live="polite">
        {message || <span className="text-parchment/40">Spell a word, letter by letter.</span>}
        <span className="ml-0.5 inline-block h-[1.1em] w-[3px] bg-glow candle-glow" aria-hidden />
      </div>
      <div className="grid grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => {
          const word = predictions[i]
          return word ? (
            <Tile key={`p-${word}`} id={`predict-${i}`} tone="brass" onSelect={() => setMessage((m) => completeWord(m, word))} className="min-h-[72px]! py-2">
              <span className="text-[clamp(1.1rem,1.8vw,1.6rem)] font-bold">{word}</span>
            </Tile>
          ) : (
            <div key={`empty-${i}`} className="min-h-[72px] rounded-2xl border border-dashed border-brass-700/50" />
          )
        })}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-8 gap-2.5">
        {keys.map((k) => (
          <Tile key={k.id} id={k.id} tone={k.tone ?? 'plain'} onSelect={k.act} className="min-h-[64px]! min-w-0! px-1 py-1">
            <span className={`${k.label.length === 1 ? 'engraved text-[clamp(1.5rem,2.6vw,2.4rem)]' : 'text-[clamp(0.95rem,1.4vw,1.25rem)] font-bold'}`}>{k.label}</span>
          </Tile>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Navigation column
// ---------------------------------------------------------------------------

function Nav({ page, setPage, conv }: { page: Page; setPage: (p: Page) => void; conv: Conversation }) {
  const item = (id: Page, label: string) => (
    <Tile id={`nav-${id}`} tone={page === id ? 'brass' : 'quiet'} onSelect={() => setPage(id)} className="min-h-[72px]! flex-1">
      <span className="engraved text-[clamp(1rem,1.5vw,1.35rem)]">{label}</span>
    </Tile>
  )
  return (
    <nav aria-label="Board pages" className="flex w-[clamp(150px,17vw,240px)] shrink-0 flex-col gap-3">
      {item('replies', 'Replies')}
      {item('needs', 'Needs')}
      {item('spell', 'Spell')}
      <Tile id="nav-repeat" tone="quiet" onSelect={conv.repeatLast} className="min-h-[72px]! flex-1">
        <span className="engraved text-[clamp(1rem,1.5vw,1.35rem)]">Say again</span>
      </Tile>
      <Tile id="nav-help" tone="danger" onSelect={() => engine.triggerEmergency()} className="min-h-[72px]! flex-1">
        <span className="font-display text-[clamp(1rem,1.5vw,1.35rem)] font-bold tracking-wider">Call for help</span>
      </Tile>
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Glance mode: four huge quadrants, the centre is a resting place
// ---------------------------------------------------------------------------

interface GlanceItem {
  key: string
  text: string
  act: () => void
  tone?: 'danger'
}

function GlanceBoard({ conv, language }: { conv: Conversation; language: Settings['language'] }) {
  const [pageIndex, setPageIndex] = useState(0)
  const items: GlanceItem[] = [
    ...conv.suggestions.map((s) => ({ key: s.id, text: s.text, act: () => conv.say(s.text, s.id) })),
    ...QUICK_NEED_IDS.map((id) => PHRASES.find((p) => p.id === id))
      .filter((p) => p !== undefined)
      .map((p) => ({ key: p.id, text: phraseText(p, language), act: () => conv.say(phraseText(p, language), p.id) })),
    { key: 'help', text: 'Call for help', act: () => engine.triggerEmergency(), tone: 'danger' as const },
  ]
  const perPage = 3
  const pages = Math.ceil(items.length / perPage)
  const current = items.slice((pageIndex % pages) * perPage, (pageIndex % pages) * perPage + perPage)

  // A new question returns to the first page of replies.
  useEffect(() => setPageIndex(0), [conv.heard])

  const positions = ['tl', 'tr', 'bl'] as const
  return (
    <main className="relative grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-[14vmin] px-5 pb-3">
      {current.map((it, i) => (
        <Tile key={`${it.key}-${pageIndex}`} id={`glance-${positions[i]}`} tone={it.tone ?? 'plain'} onSelect={it.act} lang={language}>
          <span className="text-[clamp(1.4rem,3vw,2.8rem)] font-bold leading-snug">{it.text}</span>
        </Tile>
      ))}
      {current.length < 3 && Array.from({ length: 3 - current.length }, (_, i) => <div key={`gap-${i}`} />)}
      <Tile id="glance-br" tone="brass" onSelect={() => setPageIndex((p) => p + 1)}>
        <span className="engraved text-[clamp(1.4rem,2.6vw,2.4rem)]">More</span>
        <span className="mt-2 block text-sm text-brass-400">
          page {(pageIndex % pages) + 1} of {pages}
        </span>
      </Tile>
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 flex size-[22vmin] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-dashed border-brass-700 text-center text-sm text-brass-500">
        rest here
      </div>
    </main>
  )
}

// ---------------------------------------------------------------------------
// Conversation history
// ---------------------------------------------------------------------------

function HistoryStrip({ conv }: { conv: Conversation }) {
  const recent = conv.history.slice(-4)
  return (
    <footer className="border-t border-brass-700/40 bg-wood-950/60 px-5 py-2.5">
      <ol className="flex gap-6 overflow-hidden whitespace-nowrap text-sm" aria-label="Recent conversation">
        {recent.length === 0 && <li className="text-parchment/40">The conversation will appear here.</li>}
        {recent.map((t, i) => (
          <li key={`${i}-${t.text}`} className="truncate">
            <span className={`mr-2 font-bold uppercase tracking-wider ${t.who === 'speaker' ? 'text-brass-300' : 'text-parchment/60'}`}>
              {t.who === 'speaker' ? 'You' : 'They'}
            </span>
            <span className="text-parchment/90">{t.text}</span>
          </li>
        ))}
      </ol>
    </footer>
  )
}
