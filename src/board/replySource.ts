/**
 * Which replies are on the board, and why (board-ui R9.4). The strip shows this next to the
 * partner's words so the caregiver can tell smart replies from the offline phrase bank.
 */
export type ReplySourceId = 'smart' | 'off' | 'network' | 'unavailable'

export interface ReplySourceChip {
  id: ReplySourceId
  text: string
}

export interface ReplySourceInput {
  /** The Smart replies switch. */
  cloudOn: boolean
  /** `navigator.onLine`. */
  online: boolean
  /** Whether the last request for smart replies returned replies. null before any request. */
  lastRequestOk: boolean | null
}

export function replySourceChip({ cloudOn, online, lastRequestOk }: ReplySourceInput): ReplySourceChip {
  if (!cloudOn) return { id: 'off', text: 'Offline replies: switch is off' }
  if (!online) return { id: 'network', text: 'Offline replies: no network' }
  if (lastRequestOk === false) return { id: 'unavailable', text: 'Offline replies: smart replies unavailable' }
  return { id: 'smart', text: 'Smart replies' }
}
