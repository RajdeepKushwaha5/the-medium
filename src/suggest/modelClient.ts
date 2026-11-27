/**
 * modelClient.ts
 * Asks api/suggest for four replies written in the speaker's own voice.
 * Never throws and never blocks the board: on timeout, offline, or any
 * error it returns null and the offline suggestions simply stay.
 *
 * privacy.md: only text is sent. The caller controls the cloud switch.
 */

import { cleanReplies, type SuggestRequest } from '../../shared/suggestSchema.ts'

export const AI_TIMEOUT_MS = 6000
const ENDPOINT = '/api/suggest'

export async function fetchAiReplies(
  request: SuggestRequest,
  fetchFn: typeof fetch = fetch,
  timeoutMs: number = AI_TIMEOUT_MS,
): Promise<string[] | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetchFn(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    })
    if (!res.ok) return null
    const body: unknown = await res.json()
    const replies = cleanReplies((body as { replies?: unknown } | null)?.replies)
    return replies.length > 0 ? replies : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
