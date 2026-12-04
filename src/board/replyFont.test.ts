import { describe, expect, it } from 'vitest'
import { MAX_REPLY_CHARS } from '../../shared/suggestSchema.ts'
import {
  FULL_SIZE_MAX_CHARS,
  LONG_REPLY_SCALE,
  MEDIUM_REPLY_SCALE,
  SHORT_REPLY_SCALE,
  replyFontSize,
  replyFontStep,
} from './replyFont.ts'
describe('replyFontStep (R9.6, design.md section 2.3)', () => {
  it('draws a short reply at 150 percent, up to 20 characters', () => {
    expect(replyFontStep('')).toBe(1.5)
    expect(replyFontStep('x'.repeat(20))).toBe(1.5)
  })
  it('draws 21 to 40 characters at 125 percent', () => {
    expect(replyFontStep('x'.repeat(21))).toBe(1.25)
    expect(replyFontStep('x'.repeat(40))).toBe(1.25)
  })
  it('uses the full size from 41 to exactly 60 characters', () => {
    expect(replyFontStep('x'.repeat(41))).toBe(1)
    expect(replyFontStep('x'.repeat(60))).toBe(1)
  })
  it('steps down to 90 percent from 61 characters', () => {
    expect(replyFontStep('x'.repeat(61))).toBe(0.9)
    expect(replyFontStep('x'.repeat(MAX_REPLY_CHARS))).toBe(0.9)
  })
  it('keeps the longest allowed reply at 90 percent and anything longer too', () => {
    expect(MAX_REPLY_CHARS).toBe(90)
    expect(replyFontStep('x'.repeat(200))).toBe(0.9)
  })
  it('counts Hindi text the way the server does, by length', () => {
    expect(replyFontStep('म'.repeat(60))).toBe(1)
    expect(replyFontStep('म'.repeat(61))).toBe(0.9)
  })
  it('exposes its limits', () => {
    expect(FULL_SIZE_MAX_CHARS).toBe(60)
    expect(LONG_REPLY_SCALE).toBe(0.9)
    expect(SHORT_REPLY_SCALE).toBe(1.5)
    expect(MEDIUM_REPLY_SCALE).toBe(1.25)
  })
  it('writes the CSS size from the reply token', () => {
    expect(replyFontSize('Yes')).toBe('calc(var(--fs-reply) * 1.5)')
    expect(replyFontSize('x'.repeat(50))).toBe('calc(var(--fs-reply) * 1)')
    expect(replyFontSize('x'.repeat(75))).toBe('calc(var(--fs-reply) * 0.9)')
  })
})
