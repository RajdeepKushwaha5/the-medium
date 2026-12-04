import { describe, expect, it } from 'vitest'
import { addLetter, addMark, addSpace, deleteLast } from './spellText.ts'

describe('how keys change the message', () => {
  it('adds a letter in lower case', () => {
    expect(addLetter('', 'H')).toBe('h')
    expect(addLetter('he', 'L')).toBe('hel')
  })

  it('adds one space, never two, never at the start', () => {
    expect(addSpace('hello')).toBe('hello ')
    expect(addSpace('hello ')).toBe('hello ')
    expect(addSpace('')).toBe('')
  })

  it('deletes one character, and nothing from an empty message', () => {
    expect(deleteLast('help')).toBe('hel')
    expect(deleteLast('')).toBe('')
  })

  it('puts a mark straight after the last word, then a space', () => {
    expect(addMark('how are you ', '? ')).toBe('how are you? ')
    expect(addMark('stop', '! ')).toBe('stop! ')
    expect(addMark('yes', ', ')).toBe('yes, ')
  })

  it('does nothing for a mark on an empty message', () => {
    expect(addMark('', '? ')).toBe('')
    expect(addMark('   ', '. ')).toBe('   ')
  })
})
