/**
 * WCAG 2.2 contrast helpers. Pure functions, no DOM. Used by the theme test to
 * check every text and background pair in the board-ui design (section 1.3).
 */
export type Rgb = readonly [number, number, number]

/** Parses `#rgb` or `#rrggbb`. Throws on anything else so a typo in a token fails loudly. */
export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m || m[1] === undefined) throw new Error(`Not a hex colour: ${hex}`)
  const digits = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]
  return [
    parseInt(digits.slice(0, 2), 16),
    parseInt(digits.slice(2, 4), 16),
    parseInt(digits.slice(4, 6), 16),
  ]
}

/** Paints `fg` over `bg` at the given opacity (0 to 1) and returns the resulting opaque colour. */
export function blend(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  const mix = (a: number, b: number): number => Math.round(a * alpha + b * (1 - alpha))
  return [mix(fg[0], bg[0]), mix(fg[1], bg[1]), mix(fg[2], bg[2])]
}

function linearise(channel: number): number {
  const c = channel / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(rgb: Rgb): number {
  return 0.2126 * linearise(rgb[0]) + 0.7152 * linearise(rgb[1]) + 0.0722 * linearise(rgb[2])
}

/** Contrast ratio between two opaque colours, 1 to 21. Order does not matter. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
