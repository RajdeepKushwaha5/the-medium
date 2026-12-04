/** How each key changes the message on the letter board. Pure, so it is easy to test. */
export function addLetter(message: string, letter: string): string {
  return message + letter.toLowerCase()
}

/** One space, never two in a row, never at the start. */
export function addSpace(message: string): string {
  return message === '' || message.endsWith(' ') ? message : `${message} `
}

export function deleteLast(message: string): string {
  return message.slice(0, -1)
}

/** A mark such as "? " goes straight after the last word, then a space. Nothing happens on an empty message. */
export function addMark(message: string, mark: string): string {
  return message.trim() === '' ? message : `${message.trimEnd()}${mark}`
}
