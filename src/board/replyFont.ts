/**
 * How big a reply is drawn (board-ui design.md section 2.3). Replies are at most 90 characters
 * (`MAX_REPLY_CHARS`). Short replies use the spare room in the tile: up to 20 characters are drawn
 * at 150 percent of the `reply` size and up to 40 at 125 percent. Up to 60 use the full `reply`
 * size. Longer ones use 90 percent, which still fits the tile at every supported size, even in Hindi.
 */
export const FULL_SIZE_MAX_CHARS = 60
export const SHORT_REPLY_MAX_CHARS = 20
export const MEDIUM_REPLY_MAX_CHARS = 40
export const SHORT_REPLY_SCALE = 1.5
export const MEDIUM_REPLY_SCALE = 1.25
export const LONG_REPLY_SCALE = 0.9
export type ReplyFontStep = typeof SHORT_REPLY_SCALE | typeof MEDIUM_REPLY_SCALE | 1 | typeof LONG_REPLY_SCALE
export function replyFontStep(text: string): ReplyFontStep {
  const n = text.length
  if (n <= SHORT_REPLY_MAX_CHARS) return SHORT_REPLY_SCALE
  if (n <= MEDIUM_REPLY_MAX_CHARS) return MEDIUM_REPLY_SCALE
  return n <= FULL_SIZE_MAX_CHARS ? 1 : LONG_REPLY_SCALE
}
/** The CSS font size for a reply: the `reply` token times the step. */
export function replyFontSize(text: string): string {
  return `calc(var(--fs-reply) * ${replyFontStep(text)})`
}
