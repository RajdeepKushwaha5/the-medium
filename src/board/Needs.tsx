import { useDensityValue } from '@/app/density.ts'
import type { Language } from '@/profile/settingsSchema.ts'
import { PHRASES, QUICK_NEED_IDS, phraseText, type Phrase } from '@/suggest/phrases.ts'
import type { IconName } from './icons.tsx'
import { Tile } from './Tile.tsx'

type NeedId = (typeof QUICK_NEED_IDS)[number]

const NEED_ICONS: Record<NeedId, IconName> = {
  pain: 'pain',
  water: 'water',
  toilet: 'toilet',
  'move-me': 'move',
  'too-hot': 'hot',
  'too-cold': 'cold',
  yes: 'yes',
  no: 'no',
  wait: 'wait',
}

/**
 * One or two words for the tile. The whole sentence is what is spoken, and it is in the tile's
 * accessible name. Whole sentences do not fit nine tiles on a 1366 by 768 screen at a size that
 * can be read from a bed (design.md section 10.1).
 */
export const NEED_LABELS: Record<Language, Record<NeedId, string>> = {
  en: {
    pain: 'Pain',
    water: 'Water',
    toilet: 'Toilet',
    'move-me': 'Move me',
    'too-hot': 'Too hot',
    'too-cold': 'Too cold',
    yes: 'Yes',
    no: 'No',
    wait: 'Wait',
  },
  hi: {
    pain: 'दर्द',
    water: 'पानी',
    toilet: 'बाथरूम',
    'move-me': 'करवट',
    'too-hot': 'गर्मी',
    'too-cold': 'ठंड',
    yes: 'हाँ',
    no: 'नहीं',
    wait: 'रुको',
  },
}

/** Icon size by density: 56 px normally, smaller where the tiles are short, larger on big screens. */
const ICON_SIZE = { roomy: 56, compact: 44, large: 72, tooSmall: 44 } as const

function SpeakingBars() {
  return (
    <span data-reply-speaking aria-hidden className="speaking-bars tile-speaking">
      <span className="speaking-bar" />
      <span className="speaking-bar" />
      <span className="speaking-bar" />
    </span>
  )
}
interface NeedsProps {
  language: Language
  /** The sentence being spoken now, if any. Its tile is lit and full contrast while the others dim. */
  speakingText?: string | null
  onChoose: (text: string, id: string) => void
}

/** The nine quick needs as a 3 by 3 grid of brass plates with an icon and a word (R10.1). */
export function Needs({ language, speakingText = null, onChoose }: NeedsProps) {
  const density = useDensityValue()
  const needs = QUICK_NEED_IDS.map((id) => PHRASES.find((p) => p.id === id)).filter((p): p is Phrase => p !== undefined)
  return (
    <div className="need-grid board-dim-tiles" data-page="needs">
      {needs.map((p) => {
        const id = p.id as NeedId
        const sentence = phraseText(p, language)
        const word = NEED_LABELS[language][id]
        const speaking = speakingText !== null && sentence === speakingText
        return (
          <Tile
            key={p.id}
            id={`need-${p.id}`}
            tone={speaking ? 'lit' : 'brass'}
            lang={language}
            className={speaking ? 'is-speaking' : ''}
            corner={speaking ? <SpeakingBars /> : undefined}
            icon={NEED_ICONS[id]}
            iconSize={ICON_SIZE[density]}
            label={`${word}. ${sentence}`}
            onSelect={() => onChoose(sentence, p.id)}
          >
            <span className="t-need">{word}</span>
          </Tile>
        )
      })}
    </div>
  )
}
