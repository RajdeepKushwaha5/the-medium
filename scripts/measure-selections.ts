/**
 * measure-selections.ts
 * For each exchange in docs/measure/exchanges.json, counts the best case selections to answer
 * it two ways on the real board:
 *
 *   (a) spelling: the fewest selections to spell the first acceptable answer on the real letter
 *       board (src/board/spellLayout.ts, src/suggest/predict.ts), taking a predicted word
 *       whenever one of the four predictions matches, plus the one Speak selection.
 *   (b) replies: the real offline suggestion pipeline (src/suggest/ranking.ts, phrase bank, no
 *       network) for the question. If any acceptable answer, or an equivalent reply the exchange
 *       file lists, is among the four shown, the cost is 1 selection. Otherwise it is a miss, and
 *       the spelling cost for that exchange's first acceptable answer is used instead.
 *
 * Run with `npm run measure`. Writes docs/measure.md. Does not touch exchanges.json.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { predictWords, completeWord } from '../src/suggest/predict.ts'
import { rankOffline, type Suggestion } from '../src/suggest/ranking.ts'

export interface Exchange {
  id: string
  question: string
  acceptableAnswers: string[]
  /** Optional: a reply with the same meaning as an acceptable answer, worded differently, that
   * should also count as a hit if the offline pipeline happens to offer it. Written by hand per
   * exchange, not generated, so this file does not grow to match whatever the pipeline returns. */
  equivalentReplies?: string[]
}

export interface ExchangesFile {
  note: string
  exchanges: Exchange[]
}

export interface SpellCount {
  /** The answer actually spelled: the first acceptable answer. */
  answer: string
  selections: number
  /** One entry per key press counted: a predicted word (taking every matching letter it covers)
   * or a single letter, plus the final Speak. For a human reader of docs/measure.md. */
  steps: string[]
}

export interface ReplyCount {
  /** 1 when a match was shown, otherwise the spelling cost used as the miss fallback. */
  selections: number
  hit: boolean
  /** The matching suggestion text, when it was a hit. */
  matchedText: string | null
}

export interface ExchangeResult {
  id: string
  question: string
  spelling: SpellCount
  replies: ReplyCount
}

/**
 * Best case letter board cost for one target sentence: at every point, if one of the four
 * predictions for what has been typed so far is a strictly shorter number of selections than
 * typing the rest of the current word letter by letter, take it in one selection (completeWord()
 * also adds the trailing space, matching the real board); otherwise type the next letter. A space
 * between words is the Space key, one selection, when no prediction already added it. Ends with
 * one Speak selection.
 *
 * Only letters A to Z and spaces are counted. Sentence punctuation (the real board keeps it behind
 * the More key, src/board/spellLayout.ts SYMBOL_KEYS) is dropped from the target before spelling:
 * speaking a sentence does not need a full stop, so the fairest best case answer leaves it out
 * rather than paying More plus the mark for something that is not required to be heard. This
 * undercounts the true cost of spelling punctuation exactly; docs/measure.md says so.
 */
export function countSpelling(target: string): SpellCount {
  const clean = target.replace(/[.,!?;:]/g, '').trim().replace(/\s+/g, ' ')
  const words = clean.length > 0 ? clean.split(' ') : []
  let typed = ''
  const steps: string[] = []

  words.forEach((word, w) => {
    let typedWord = ''
    let completedByPrediction = false
    while (typedWord.length < word.length) {
      const predictions = predictWords(typed + typedWord)
      const remaining = word.slice(typedWord.length)
      // A real win only when the prediction covers more than one more letter than typing it would
      // (completeWord() costs the same one selection as one more letter key, so it only pays off
      // once it saves at least one extra keystroke beyond that single selection).
      const predictionHit = predictions.find((p) => p.toLowerCase() === remaining.toLowerCase() && p.length >= 2)
      if (predictionHit) {
        typed = completeWord(typed + typedWord, predictionHit)
        steps.push(`predict "${predictionHit}"`)
        completedByPrediction = true
        break
      }
      const nextChar = word[typedWord.length] ?? ''
      typedWord += nextChar
      steps.push(`letter "${nextChar}"`)
    }
    if (!completedByPrediction) {
      typed = `${typed}${typedWord}`
      if (w < words.length - 1) {
        typed = `${typed} `
        steps.push('space')
      }
    }
  })
  steps.push('Speak')
  return { answer: target, selections: steps.length, steps }
}

/** Matches by exact text, case and punctuation insensitive, so "Yes." and "yes" are the same answer. */
function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/[.,!?]+$/g, '')
}

export function countReplies(exchange: Exchange, spellingSelections: number): ReplyCount {
  const suggestions: Suggestion[] = rankOffline({ heard: exchange.question, language: 'en', usage: {}, personal: [] })
  const acceptable = new Set([...exchange.acceptableAnswers, ...(exchange.equivalentReplies ?? [])].map(normalise))
  const match = suggestions.find((s) => acceptable.has(normalise(s.text)))
  if (match) return { selections: 1, hit: true, matchedText: match.text }
  return { selections: spellingSelections, hit: false, matchedText: null }
}

export function measure(exchanges: Exchange[]): ExchangeResult[] {
  return exchanges.map((exchange) => {
    const spelling = countSpelling(exchange.acceptableAnswers[0] ?? '')
    const replies = countReplies(exchange, spelling.selections)
    return { id: exchange.id, question: exchange.question, spelling, replies }
  })
}

function table(results: ExchangeResult[]): string {
  const rows = results.map((r) => {
    const replyNote = r.replies.hit ? `hit: "${r.replies.matchedText}"` : 'miss (fell back to spelling)'
    return `| ${r.question} | ${r.spelling.selections} | ${r.replies.selections} | ${replyNote} |`
  })
  return [
    '| Question | Spelling (selections) | Replies (selections) | Reply result |',
    '|---|---|---|---|',
    ...rows,
  ].join('\n')
}

export function report(results: ExchangeResult[], note: string, now: Date): string {
  const totalSpelling = results.reduce((sum, r) => sum + r.spelling.selections, 0)
  const totalReplies = results.reduce((sum, r) => sum + r.replies.selections, 0)
  const misses = results.filter((r) => !r.replies.hit).length
  const avgSpelling = (totalSpelling / results.length).toFixed(1)
  const avgReplies = (totalReplies / results.length).toFixed(1)
  const dateStr = now.toISOString().slice(0, 10)

  return `# Measured result: selections per answer

Generated by \`npm run measure\` (\`scripts/measure-selections.ts\`) on ${dateStr}.

${table(results)}

## Totals

- Spelling, best case, all ${results.length} exchanges: **${totalSpelling} selections** (average ${avgSpelling} per answer).
- Suggested replies, offline, all ${results.length} exchanges: **${totalReplies} selections** (average ${avgReplies} per answer).
- Misses (no acceptable answer or listed equivalent was among the four offline replies): **${misses} of ${results.length}**. A miss falls back to the spelling cost above, so it does not understate the real cost.

## Limits

- This is a best case count: no mis-selections, no corrections, no dwell time, just the fewest selections a perfect run would take.
- Offline replies only: the phrase bank and ranking in \`src/suggest/ranking.ts\`, with no network and no Gemini. Smart replies (Part 2 scope ends at the offline pipeline) are not measured here.
- Not tested with real users: this is a count against the code, not a timed or observed study with a speaker.
- Spelling counts letters and spaces only. Full stops, commas and question marks sit behind the letter board's More key (one selection to open it, one more for the mark); they are left out of the target sentence before counting, which makes the spelling number a little lower than the true cost of spelling the exact punctuation shown in exchanges.json.
- ${note}
`
}

/** Reads exchanges.json, measures, writes docs/measure.md, and prints it. The CLI entry point. */
export function main(): void {
  const exchangesPath = resolve(import.meta.dirname, '../docs/measure/exchanges.json')
  const file = JSON.parse(readFileSync(exchangesPath, 'utf8')) as ExchangesFile
  const results = measure(file.exchanges)
  const out = report(results, file.note, new Date())
  writeFileSync(resolve(import.meta.dirname, '../docs/measure.md'), out)
  // eslint-disable-next-line no-console
  console.log(out)
}
