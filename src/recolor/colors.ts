/** Colours of the generated sprites and of a look, and the recolouring instructions (`Tint`) for one layer. */
import { HAIR_COLORS, OUTFIT_COLORS, SKIN_COLORS, type LookSkin, type LookStyle } from '../look'

export type RGB = [number, number, number]

export const hex = (value: string): RGB => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)]
export const shade = (c: RGB, f: number): RGB => [Math.min(255, Math.floor(c[0] * f)), Math.min(255, Math.floor(c[1] * f)), Math.min(255, Math.floor(c[2] * f))]
export const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] * (1 - t) + b[0] * t), Math.round(a[1] * (1 - t) + b[1] * t), Math.round(a[2] * (1 - t) + b[2] * t)]
export const WHITE: RGB = [255, 255, 255]
export const CORAL: RGB = [229, 155, 116]
export const INK: RGB = [26, 40, 56]
export const GOLD: RGB = [201, 161, 59]

/** Same skin shades the sprite generator uses: base, shadow, blush. */
export function skinPalette(color: string): [RGB, RGB, RGB] {
  const s = hex(color)
  return [s, shade(s, 0.84), [Math.floor(s[0] * 0.8 + CORAL[0] * 0.2), Math.floor(s[1] * 0.8 + CORAL[1] * 0.2), Math.floor(s[2] * 0.8 + CORAL[2] * 0.2)]]
}

export const SOURCE_SKIN = skinPalette(SKIN_COLORS[0])
export const SOURCE_HAIR: Record<LookStyle, [RGB, RGB]> = { m: [hex('#6b3f2a'), hex('#8a5a3c')], f: [hex('#3d2a22'), hex('#5e4234')] }
export const SOURCE_OUTFIT: [RGB, RGB, RGB] = [hex('#5e9fa8'), hex('#86bdc4'), hex('#46808a')]
export type Origin = { x: number; y: number }

export interface Tint {
  skin?: LookSkin
  hair?: { style: LookStyle; index: number; hairstyle: number; origin: Origin }
  outfit?: number
  /** Look v2 pattern (0 plain). Without it the old rule applies: colour i wears pattern i + 1 when patternOrigin is set. */
  pattern?: number
  patternOrigin?: Origin
  glasses?: Origin
  frame?: number
  /** Head-layer parts of Look v2, anchored at the head origin. */
  face?: { origin: Origin; hair: number; brows: number; beard: number; scarf: number; accessory: number }
  /** Torso-layer parts of Look v2: garment type (drawn in source colours before recolouring) and chest accessories. */
  top?: { origin: Origin; kind: number; style: LookStyle; accessory: number }
}

/** Pattern strength at a pixel; x and y are in physical pixels, k is physical pixels per art pixel (lines stay one pixel thin). */
export function outfitPattern(index: number, x: number, y: number, k = 1): number {
  const m = (v: number, n: number) => ((v % (n * k)) + n * k) % (n * k)
  switch (index) {
    case 0: return m(x, 4) === 0 ? 0.32 : 0
    case 1: return m(x, 5) === 0 || m(y, 5) === 0 ? 0.25 : 0
    case 2: return m(y, 4) === 0 ? 0.32 : 0
    case 3: return Math.abs(m(x, 6) - 3 * k) + Math.abs(m(y, 6) - 3 * k) === 3 * k ? 0.28 : 0
    case 4: return m(x, 5) === 0 && m(y, 4) === 0 ? 0.55 : 0
    default: return m(x + y, 5) === 0 ? 0.38 : 0
  }
}

/** The source-to-target colour pairs of a tint's skin, hair and outfit. */
export function pairs(tint: Tint): [RGB, RGB][] {
  const out: [RGB, RGB][] = []
  if (tint.skin) {
    const target = skinPalette(SKIN_COLORS[tint.skin - 1])
    for (let i = 0; i < 3; i += 1) out.push([SOURCE_SKIN[i], target[i]])
  }
  if (tint.hair) {
    const base = hex(HAIR_COLORS[tint.hair.index])
    const [sb, sl] = SOURCE_HAIR[tint.hair.style]
    out.push([sb, base], [sl, mix(base, WHITE, 0.2)])
  }
  if (tint.outfit !== undefined) {
    const base = hex(OUTFIT_COLORS[tint.outfit])
    out.push([SOURCE_OUTFIT[0], base], [SOURCE_OUTFIT[1], mix(base, WHITE, 0.25)], [SOURCE_OUTFIT[2], shade(base, 0.78)])
  }
  return out
}
