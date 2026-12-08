/**
 * Colour parsing and WCAG contrast: the part of the colour maths the theme list needs at startup (theme bar colour).
 * The tone maths (tone.ts) loads with the theme generator and the scene recolouring.
 */

export type Rgb = readonly [number, number, number]
/** A colour with opacity (0..1), as the CSS tokens use them. */
export interface Colour { rgb: Rgb; alpha: number }

/** Reads `#rgb`, `#rrggbb`, `#rrggbbaa` and `rgb()`/`rgba()` colours; null for anything else. */
export function parseColour(text: string): Colour | null {
  const value = text.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3,8})$/.exec(value)
  if (hex) {
    let digits = hex[1]
    if (digits.length === 3) digits = [...digits].map((d) => d + d).join('')
    if (digits.length !== 6 && digits.length !== 8) return null
    const byte = (index: number) => parseInt(digits.slice(index * 2, index * 2 + 2), 16)
    return { rgb: [byte(0), byte(1), byte(2)], alpha: digits.length === 8 ? byte(3) / 255 : 1 }
  }
  const fn = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(value)
  if (fn) return { rgb: [Number(fn[1]), Number(fn[2]), Number(fn[3])], alpha: fn[4] === undefined ? 1 : fn[5] ? Number(fn[4]) / 100 : Number(fn[4]) }
  return null
}

/** WCAG 2 relative luminance. */
export function luminance([r, g, b]: Rgb): number {
  const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG 2 contrast ratio of two opaque colours (1..21). */
export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
