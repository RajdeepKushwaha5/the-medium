/**
 * predict.ts
 * Word prediction for the letter board: after each letter, four words. The ones
 * that start with what has been typed come first, then common words. Names and phrases from
 * the speaker's profile come first, because they are the words this person
 * actually needs.
 */

const COMMON_WORDS = [
  'i', 'you', 'the', 'a', 'to', 'and', 'is', 'it', 'please', 'want', 'need', 'my', 'me', 'not',
  'yes', 'no', 'can', 'do', 'have', 'help', 'water', 'thank', 'thanks', 'love', 'good', 'feel',
  'pain', 'tired', 'sleep', 'eat', 'drink', 'hot', 'cold', 'more', 'less', 'now', 'later', 'today',
  'tomorrow', 'here', 'there', 'what', 'when', 'where', 'who', 'why', 'how', 'that', 'this', 'with',
  'for', 'of', 'in', 'on', 'at', 'up', 'down', 'off', 'out', 'go', 'come', 'call', 'tell', 'see',
  'look', 'turn', 'move', 'bed', 'chair', 'window', 'door', 'light', 'music', 'tv', 'phone',
  'doctor', 'nurse', 'medicine', 'toilet', 'bathroom', 'blanket', 'pillow', 'food', 'tea', 'coffee',
  'juice', 'milk', 'hungry', 'thirsty', 'happy', 'sad', 'scared', 'angry', 'bored', 'okay', 'fine',
  'better', 'worse', 'again', 'stop', 'wait', 'slow', 'fast', 'home', 'family', 'mother', 'father',
  'son', 'daughter', 'wife', 'husband', 'friend', 'brother', 'sister', 'morning', 'night', 'time',
  'please', 'sorry', 'hello', 'goodbye', 'mouth', 'head', 'back', 'leg', 'arm', 'hand', 'foot',
  'itch', 'itchy', 'uncomfortable', 'position', 'news', 'cricket', 'match', 'book', 'read', 'open',
  'close', 'closed', 'washroom', 'fan', 'ac', 'air', 'outside', 'walk', 'wheelchair', 'glasses',
]

export const PREDICTION_COUNT = 4

/**
 * Always four words, so the letter board never shows an empty slot. Words that start with the
 * current partial word come first (the speaker's own words before the common ones). Any slots left
 * are filled with the speaker's other words, then the most common words. After a space, or with
 * nothing typed, that gives four likely next words.
 */
export function predictWords(typed: string, personalWords: string[] = []): string[] {
  const parts = typed.toLowerCase().split(/\s+/)
  const partial = parts[parts.length - 1] ?? ''
  const seen = new Set<string>()
  const out: string[] = []
  const pool = [...personalWords.map((w) => w.toLowerCase()), ...COMMON_WORDS]
  const take = (accept: (word: string) => boolean): void => {
    for (const word of pool) {
      if (out.length >= PREDICTION_COUNT) return
      if (seen.has(word) || word === partial || !accept(word)) continue
      seen.add(word)
      out.push(word)
    }
  }
  if (partial) take((word) => word.length > partial.length && word.startsWith(partial))
  take(() => true)
  return out
}/** Replaces the partial word at the end of the message with the chosen word, plus a space. */
export function completeWord(typed: string, word: string): string {
  const trimmedEnd = typed.replace(/\S*$/, '')
  return `${trimmedEnd}${word} `
}
