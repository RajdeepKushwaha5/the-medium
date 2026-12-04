import { describe, expect, it } from 'vitest'
import { blend, contrastRatio, hexToRgb, relativeLuminance } from './contrast.ts'

describe('hexToRgb', () => {
  it('reads six and three digit hex', () => {
    expect(hexToRgb('#f3e6c8')).toEqual([243, 230, 200])
    expect(hexToRgb('#fff')).toEqual([255, 255, 255])
  })
  it('throws on anything else', () => {
    expect(() => hexToRgb('red')).toThrow()
    expect(() => hexToRgb('#12345')).toThrow()
  })
})

describe('contrastRatio', () => {
  it('is 21 for black on white, in either order', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5)
    expect(contrastRatio([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 5)
  })
  it('is 1 for the same colour', () => {
    expect(contrastRatio([17, 9, 4], [17, 9, 4])).toBeCloseTo(1, 5)
  })
  it('matches a known pair: parchment on wood-900 is about 15.93', () => {
    expect(contrastRatio(hexToRgb('#f3e6c8'), hexToRgb('#110904'))).toBeCloseTo(15.93, 1)
  })
  it('has luminance 0 for black and 1 for white', () => {
    expect(relativeLuminance([0, 0, 0])).toBe(0)
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 5)
  })
})

describe('blend', () => {
  it('returns the background at alpha 0 and the foreground at alpha 1', () => {
    expect(blend([255, 0, 0], [0, 0, 255], 0)).toEqual([0, 0, 255])
    expect(blend([255, 0, 0], [0, 0, 255], 1)).toEqual([255, 0, 0])
  })
  it('mixes halfway and rounds', () => {
    expect(blend([255, 255, 255], [0, 0, 0], 0.5)).toEqual([128, 128, 128])
  })
  it('gives the hovered plaque colour from the design (#594022)', () => {
    expect(blend([255, 200, 110], hexToRgb('#2a190c'), 0.22)).toEqual([89, 64, 34])
  })
})
