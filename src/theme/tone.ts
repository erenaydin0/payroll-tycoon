/**
 * Pure colour maths shared by the theme generator, the scene recolouring and the contrast test. No DOM, no React.
 * A Tone turns one colour into another from that colour alone (no neighbours, no blending), so applying it to a
 * pixel-art layer maps each source colour to exactly one result and the art stays crisp.
 */

export type Rgb = readonly [number, number, number]
/** A colour with opacity (0..1), as the CSS tokens use them. */
export interface Colour { rgb: Rgb; alpha: number }

/**
 * Hue: pulled toward `to` degrees; `keep` 1 leaves hues alone, 0 makes everything that hue. `resist` (0..1) lets
 * vivid colours (high chroma, not merely pale) keep their own hue anyway (a gold highlight stays gold in a blue theme). `sat` scales
 * saturation; `tint` gives pure greys (white, black, #888) that saturation, in the hue `to`, so a dark theme's
 * cards are navy rather than neutral black.
 * Lightness, one of two ways. `lo`..`hi` (default 0..1): the lightness of black and of white, with the colours between
 * following `lo + (hi - lo) * lightness^gamma`. Or `luminance` (exact contrast): 'keep' gives every colour its
 * old WCAG luminance, so every contrast ratio of the default palette survives the hue change; a number inverts the
 * luminances for a dark theme (white becomes that luminance) and keeps every contrast ratio too.
 */
export interface Tone { to: number; keep: number; sat: number; tint?: number; resist?: number; lo?: number; hi?: number; gamma?: number; luminance?: 'keep' | number }

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const wrap180 = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180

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

export const toHex = ([r, g, b]: Rgb): string => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')

/** Same notation as the source: 8-digit hex stays hex, rgb()/rgba() stays rgba(), plain stays #rrggbb. */
export function formatLike(original: string, colour: Colour): string {
  const text = original.trim()
  if (text.startsWith('rgb')) return colour.alpha >= 1 ? `rgb(${colour.rgb.join(', ')})` : `rgba(${colour.rgb.join(', ')}, ${Math.round(colour.alpha * 100) / 100})`
  const alpha = Math.round(colour.alpha * 255)
  return toHex(colour.rgb) + (/^#[0-9a-f]{8}$/i.test(text) ? alpha.toString(16).padStart(2, '0') : '')
}

function toHsl([r, g, b]: Rgb): [number, number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255]
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4
  return [h * 60, s, l]
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

export function tone(rgb: Rgb, spec: Tone): Rgb {
  const [h, s, l] = toHsl(rgb)
  const chroma = (Math.max(...rgb) - Math.min(...rgb)) / 255
  const vivid = spec.resist ? spec.resist * smooth((chroma - 0.3) / 0.35) : 0
  const keep = spec.keep + (1 - spec.keep) * vivid
  const grey = chroma < 0.02 && spec.tint !== undefined
  const hue = grey ? spec.to : (((spec.to + keep * wrap180(h - spec.to)) % 360) + 360) % 360
  const sat = grey ? spec.tint! : clamp(s * spec.sat)
  if (spec.luminance === undefined) return fromHsl(hue, sat, clamp((spec.lo ?? 0) + ((spec.hi ?? 1) - (spec.lo ?? 0)) * Math.pow(l, spec.gamma ?? 1)))
  const y = luminance(rgb)
  // Inversion keeps (Y + 0.05) ratios: (Y' + 0.05) * (Y + 0.05) is constant, scaled so white lands on the floor.
  const target = spec.luminance === 'keep' ? y : Math.min(1, ((spec.luminance + 0.05) * 1.05) / (y + 0.05) - 0.05)
  let [low, high] = [0, 1]
  for (let step = 0; step < 24; step += 1) {
    const mid = (low + high) / 2
    if (luminance(fromHsl(hue, sat, mid)) < target) low = mid
    else high = mid
  }
  return fromHsl(hue, sat, (low + high) / 2)
}

const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x) }

/** WCAG 2 relative luminance. */
function luminance([r, g, b]: Rgb): number {
  const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG 2 contrast ratio of two opaque colours (1..21). */
export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
