import type { Turn } from '../../shared/suggestSchema.ts'

export const EMPTY_HISTORY_TEXT = 'The conversation will appear here.'

/**
 * The last few turns of the conversation, newest at the bottom (R13.4). Three lines normally and
 * two in compact density, one line each. The text is complete in the page; long lines are cut
 * with an ellipsis only on screen.
 */
export function HistoryStrip({ turns, count }: { turns: Turn[]; count: number }) {
  const recent = turns.slice(-count)
  return (
    <ol aria-label="Recent conversation" data-history className="board-history history-panel t-history">
      {recent.length === 0 && <li className="text-parchment-muted">{EMPTY_HISTORY_TEXT}</li>}
      {recent.map((turn, i) => (
        <li key={`${turns.length - recent.length + i}-${turn.text}`} className="flex min-w-0 gap-2">
          <span className={`shrink-0 font-bold ${turn.who === 'speaker' ? 'text-brass-300' : 'text-parchment-muted'}`}>
            {turn.who === 'speaker' ? 'You' : 'They'}
          </span>
          <span className="min-w-0 flex-1 truncate text-parchment">{turn.text}</span>
        </li>
      ))}
    </ol>
  )
}
