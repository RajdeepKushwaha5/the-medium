import { useDensityValue } from '@/app/density.ts'
import { installedLanguageCodes, packFor } from '@/lang/registry.ts'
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
/**
 * Built from the installed language packs (language-packs spec, task 6), so there is one source
 * of this text, src/lang. Kept as this same `Record<Language, Record<NeedId, string>>` shape and
 * export name so every existing caller and test is unaffected by the move.
 */
export const NEED_LABELS: Record<string, Record<NeedId, string>> & { en: Record<NeedId, string>; hi: Record<NeedId, string> } = Object.fromEntries(
  installedLanguageCodes().map((code) => [code, packFor(code).needLabels]),
) as Record<string, Record<NeedId, string>> & { en: Record<NeedId, string>; hi: Record<NeedId, string> }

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
        const word = packFor(language).needLabels[id]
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
