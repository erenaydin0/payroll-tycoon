import { useEffect, useRef, useState } from 'react'
import { currentThemeId, subscribeTheme, useThemeId } from './theme/theme'
import { sceneRemap } from './theme/sceneMap'
import { DEFAULT_THEME_ID, themeById, type ThemeId } from './theme/themes'
import { HAIR_COLORS, OUTFIT_COLORS, SCARF_COLORS, SKIN_COLORS, type LookSkin, type LookStyle } from './look'
import { artOfUrl } from './art/artFiles'

type RGB = [number, number, number]

const hex = (value: string): RGB => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)]
const shade = (c: RGB, f: number): RGB => [Math.min(255, Math.floor(c[0] * f)), Math.min(255, Math.floor(c[1] * f)), Math.min(255, Math.floor(c[2] * f))]
const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] * (1 - t) + b[0] * t), Math.round(a[1] * (1 - t) + b[1] * t), Math.round(a[2] * (1 - t) + b[2] * t)]
const WHITE: RGB = [255, 255, 255]
const CORAL: RGB = [229, 155, 116]

/** Same skin shades the sprite generator uses: base, shadow, blush. */
function skinPalette(color: string): [RGB, RGB, RGB] {
  const s = hex(color)
  return [s, shade(s, 0.84), [Math.floor(s[0] * 0.8 + CORAL[0] * 0.2), Math.floor(s[1] * 0.8 + CORAL[1] * 0.2), Math.floor(s[2] * 0.8 + CORAL[2] * 0.2)]]
}

const SOURCE_SKIN = skinPalette(SKIN_COLORS[0])
const SOURCE_HAIR: Record<LookStyle, [RGB, RGB]> = { m: [hex('#6b3f2a'), hex('#8a5a3c')], f: [hex('#3d2a22'), hex('#5e4234')] }
const SOURCE_OUTFIT: [RGB, RGB, RGB] = [hex('#5e9fa8'), hex('#86bdc4'), hex('#46808a')]
const INK: RGB = [26, 40, 56]
export type Origin = { x: number; y: number }

// Hair above the common face, by HAIRSTYLE_LABELS index. Each row is 16 pixels, anchored to the head sprite.
const HAIR_CROWNS = [
  null,
  ['.....oooooooo...', '...oHHHHhhhho...', '..oHHHhhhhhhho..', '..ohhssssshhho..', '..ohssssssssho..'],
  ['....oo..oo......', '..oohhoohhoo....', '.ohHHhhHHhhho...', '.oohhhhhhhohoo..', '..ohhsssshhhho..'],
  ['.....oooo.......', '....ohhHho......', '.....ohho.......', '....oooooooo....', '...ohHHhhhhho...', '..ohhhhhhhhhho..', '..ohhsssssshho..', '..ohssssssssho..'],
  ['....oooooooo....', '...ohhhHHhhho...', '..ohhHHhhhhhho..', '.ohhhssssshhhho.', '.ohhsssssssshho.'],
  ['....oooooooo....', '...ohHhhHhhHo...', '..ohssssssssho..', '..osssssssssso..', '..osssssssssso..'],
  null, // shoulder length: the 'f' head has it drawn in
  ['....oooooooo....', '...osSSssssso...', '..osSsssssssso..', '..ohssssssssho..', '..ohssssssssho..'],
  ['....oooooooo....', '...ohHHhhhhho...', '..ohhHhhhhhhho..', '..ohhsssssshho..', '..ohssssssssho..'],
] as const

/** Pattern strength at a pixel; x and y are in physical pixels, k is physical pixels per art pixel (lines stay one pixel thin). */
function outfitPattern(index: number, x: number, y: number, k = 1): number {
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

/** Whether cell (i, j) of a k x k block, counted from a corner, lies in that corner's triangle (pixlib.py `corner_cell`). */
const cornerCell = (i: number, j: number, k: number) => 2 * (i + j) + 2 <= k

/**
 * A grid of symbols at k cells per cell with the generator's rules (tools/pixel/pixlib.py `upscale`): EPX/Scale2x at 2,
 * AdvMAME3x/Scale3x at 3, and at any other k (5, 7) EPX's corner test filling a triangle of each corner. Diagonals are
 * rounded, no new symbols appear; outside the grid counts as the cell itself.
 */
export function upscaleGrid(rows: readonly string[], k: number): string[] {
  if (k <= 1) return [...rows]
  const h = rows.length
  const w = rows[0]?.length ?? 0
  const out: string[][] = Array.from({ length: h * k }, () => Array<string>(w * k).fill('.'))
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const e = rows[y][x]
      const at = (dx: number, dy: number) => (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h ? e : rows[y + dy][x + dx])
      const a = at(-1, -1), b = at(0, -1), c = at(1, -1), d = at(-1, 0), f = at(1, 0), g = at(-1, 1), hh = at(0, 1), i = at(1, 1)
      const set = (cx: number, cy: number, v: string) => { out[y * k + cy][x * k + cx] = v }
      if (k === 2) {
        set(0, 0, d === b && d !== hh && b !== f ? b : e)
        set(1, 0, b === f && b !== d && f !== hh ? f : e)
        set(0, 1, hh === d && hh !== f && d !== b ? d : e)
        set(1, 1, f === hh && f !== b && hh !== d ? hh : e)
        continue
      }
      if (k !== 3) {
        const corners = [d === b && d !== hh && b !== f ? b : null, b === f && b !== d && f !== hh ? f : null,
          hh === d && hh !== f && d !== b ? d : null, f === hh && f !== b && hh !== d ? hh : null]
        for (let j = 0; j < k; j += 1) {
          for (let i = 0; i < k; i += 1) {
            let v = e
            corners.forEach((c, n) => {
              if (c !== null && cornerCell(n % 2 === 0 ? i : k - 1 - i, n < 2 ? j : k - 1 - j, k)) v = c
            })
            set(i, j, v)
          }
        }
        continue
      }
      const db = d === b && b !== f && d !== hh, bf = b === f && b !== d && f !== hh
      const dh = d === hh && d !== b && hh !== f, hf = hh === f && d !== hh && b !== f
      set(0, 0, db ? d : e)
      set(1, 0, (db && e !== c) || (bf && e !== a) ? b : e)
      set(2, 0, bf ? f : e)
      set(0, 1, (db && e !== g) || (dh && e !== a) ? d : e)
      set(1, 1, e)
      set(2, 1, (bf && e !== i) || (hf && e !== c) ? f : e)
      set(0, 2, dh ? d : e)
      set(1, 2, (dh && e !== i) || (hf && e !== g) ? hh : e)
      set(2, 2, hf ? f : e)
    }
  }
  return out.map((row) => row.join(''))
}

/**
 * Where the brows of a fine head sit, in physical pixels from the head sprite origin at k physical pixels per art
 * pixel (k > 1). Same numbers as tools/pixel/generate_assets.py `face_geometry`: eyes k x k, brows one pixel thin two
 * rows above them, from one pixel outside the eye to its inner edge, mirrored on the right.
 */
export function faceGeometry(k: number): { browY: number; left: [number, number]; right: [number, number] } {
  const width = 10 * k
  const x0 = 2 * k + Math.floor(k / 2)
  const y0 = Math.floor((3 * k) / 2)
  const left: [number, number] = [3 * k + x0 - 1, 3 * k + x0 + k - 1]
  return { browY: 5 * k + y0 - 2, left, right: [3 * k + width - 1 - (x0 + k - 1), 3 * k + width - 1 - (x0 - 1)] }
}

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

function pairs(tint: Tint): [RGB, RGB][] {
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

// Finished data URLs, oldest first. Each is a full-canvas PNG, so the cache keeps only the most recent ones:
// enough for every layer of the biggest office plus the avatars, without growing for a whole ten-year game.
const cache = new Map<string, string>()
const CACHE_LIMIT = 400
function remember(key: string, url: string) {
  cache.delete(key)
  cache.set(key, url)
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!)
}
const pending = new Map<string, Promise<string>>()

// ---------------------------------------------------------------- pixel painter (works on ImageData, physical pixels)
type Painter = { get: (x: number, y: number) => RGB | null; put: (x: number, y: number, c: RGB | null) => void }

/**
 * Reads and writes a cropped layer in the physical pixels of its whole canvas: (ox, oy) is where the crop starts, so
 * everything drawn at canvas positions (hair, glasses, garments) lands in the right place; outside the crop is ignored.
 */
function painter(data: ImageData, ox = 0, oy = 0): Painter {
  const px = data.data
  const { width: w, height: h } = data
  return {
    get: (cx, cy) => {
      const x = cx - ox, y = cy - oy
      if (x < 0 || y < 0 || x >= w || y >= h) return null
      const i = (y * w + x) * 4
      return px[i + 3] === 0 ? null : [px[i], px[i + 1], px[i + 2]]
    },
    put: (cx, cy, c) => {
      const x = cx - ox, y = cy - oy
      if (x < 0 || y < 0 || x >= w || y >= h) return
      const i = (y * w + x) * 4
      if (!c) { px[i + 3] = 0; return }
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255
    },
  }
}

const same = (a: RGB | null, b: RGB) => !!a && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
type Palette = Record<string, RGB | null>

/**
 * Paints a symbol grid of art pixels at the layer's resolution k: upscaled like the generator's figures (EPX at 2,
 * Scale3x at 3, EPX corners at 5 and 7), unless `fine` gives the grid already drawn in physical pixels for this k. '.' is left alone, '_'
 * clears; `onlyOver` limits a symbol to pixels of given colours.
 */
function paintGrid(pt: Painter, rows: readonly string[], ox: number, oy: number, pal: Palette, k: number, fine?: readonly string[], onlyOver?: Record<string, RGB[]>) {
  const at = (x: number, y: number, symbol: string) => {
    if (symbol === '.' || !(symbol in pal || symbol === '_')) return
    const allowed = onlyOver?.[symbol]
    if (allowed && !allowed.some((c) => same(pt.get(x, y), c))) return
    pt.put(x, y, symbol === '_' ? null : pal[symbol])
  }
  if (k > 1) {
    const grid = fine ?? upscaleGrid(rows, k)
    grid.forEach((row, dy) => [...row].forEach((symbol, dx) => at(ox * k + dx, oy * k + dy, symbol)))
    return
  }
  rows.forEach((row, dy) => [...row].forEach((symbol, dx) => {
    for (let i = 0; i < k; i += 1) for (let j = 0; j < k; j += 1) at((ox + dx) * k + i, (oy + dy) * k + j, symbol)
  }))
}

/** A grid from a list of filled spans: [row, fromCol, toCol, symbol]. */
function spans(w: number, h: number, list: readonly (readonly [number, number, number, string])[]): string[] {
  const g = Array.from({ length: h }, () => Array<string>(w).fill('.'))
  for (const [y, a, b, ch] of list) for (let x = a; x <= b; x += 1) if (y >= 0 && y < h && x >= 0 && x < w) g[y][x] = ch
  return g.map((r) => r.join(''))
}

// ---------------------------------------------------------------- hair
function drawHairstyle(pt: Painter, tint: Tint, k: number) {
  if (!tint.hair) return
  const { index, hairstyle, origin } = tint.hair
  const rows = HAIR_CROWNS[hairstyle]
  const base = hex(HAIR_COLORS[index])
  const skin = hex(SKIN_COLORS[(tint.skin ?? 1) - 1])
  const palette: Palette = { o: INK, h: base, H: mix(base, WHITE, 0.24), s: skin, S: mix(skin, WHITE, 0.3), r: CORAL }
  if (rows) {
    const top = origin.y + 5 - rows.length
    for (let y = top * k; y < (top + rows.length) * k; y += 1) for (let x = origin.x * k; x < (origin.x + 16) * k; x += 1) pt.put(x, y, null)
    paintGrid(pt, rows, origin.x, top, palette, k)
  }
  const extra = HAIR_EXTRAS[hairstyle]
  if (extra) paintGrid(pt, extra.rows, origin.x, origin.y + extra.dy, palette, k)
}

// Strands that hang below the crown: long hair down both sides, a ponytail on the right.
const HAIR_EXTRAS: Record<number, { dy: number; rows: string[] }> = {
  4: { dy: 5, rows: spans(16, 12, [...Array.from({ length: 11 }, (_, y) => [y, 1, 1, 'o'] as const), ...Array.from({ length: 11 }, (_, y) => [y, 2, 2, 'h'] as const), ...Array.from({ length: 11 }, (_, y) => [y, 13, 13, 'h'] as const), ...Array.from({ length: 11 }, (_, y) => [y, 14, 14, 'o'] as const), [11, 1, 2, 'o'], [11, 13, 14, 'o']]) },
  8: { dy: 2, rows: spans(16, 9, [[0, 14, 14, 'o'], [1, 13, 13, 'r'], [1, 14, 15, 'o'], ...Array.from({ length: 6 }, (_, y) => [y + 2, 14, 14, 'h'] as const), ...Array.from({ length: 6 }, (_, y) => [y + 2, 15, 15, 'o'] as const), [2, 13, 13, 'h'], [8, 14, 15, 'o']]) },
}

// ---------------------------------------------------------------- face: brows, beard, headscarf, head accessories
const BEARDS: Record<number, { lo: string[]; hi: string[] }> = {
  1: { // moustache
    lo: spans(16, 16, [[8, 6, 9, 'n']]),
    hi: spans(32, 32, [[16, 13, 14, 'n'], [16, 17, 18, 'n'], [17, 12, 19, 'n']]),
  },
  2: { // goatee: moustache joined round the mouth to a small chin beard
    lo: spans(16, 16, [[8, 6, 9, 'n'], [9, 6, 6, 'h'], [9, 9, 9, 'h'], [10, 6, 9, 'h'], [11, 7, 8, 'n']]),
    hi: spans(32, 32, [[17, 13, 18, 'n'], [18, 12, 13, 'n'], [18, 18, 19, 'n'], [19, 12, 14, 'h'], [19, 17, 19, 'h'], [20, 12, 19, 'h'], [21, 13, 18, 'h'], [22, 14, 17, 'n'], [23, 15, 16, 'n']]),
  },
  3: { // stubble, only over skin
    lo: spans(16, 16, [[8, 3, 3, 'x'], [8, 12, 12, 'x'], [8, 6, 9, 'x'], [9, 3, 5, 'x'], [9, 10, 12, 'x'], [10, 3, 12, 'x'], [11, 4, 11, 'x']]),
    hi: spans(32, 32, [[17, 13, 18, 'x'], ...Array.from({ length: 8 }, (_, i) => [16 + i, 6, 25, 'x'] as const)]).map((row, y) => [...row].map((c, x) => (c === 'x' && (x + y) % 2 === 0 && !(y >= 18 && y <= 19 && x >= 13 && x <= 18) && (y >= 18 || x <= 8 || x >= 23 || (y === 17 && x >= 13 && x <= 18)) ? 'x' : '.')).join('')),
  },
  4: { // full beard
    lo: spans(16, 16, [[5, 3, 3, 'h'], [5, 12, 12, 'h'], [6, 3, 3, 'h'], [6, 12, 12, 'h'], [7, 3, 3, 'h'], [7, 12, 12, 'h'], [8, 3, 3, 'h'], [8, 12, 12, 'h'], [8, 6, 9, 'n'], [9, 3, 6, 'h'], [9, 9, 12, 'h'], [10, 3, 12, 'h'], [10, 5, 5, 'H'], [11, 4, 11, 'h'], [12, 4, 4, 'o'], [12, 5, 10, 'n'], [12, 11, 11, 'o'], [13, 5, 10, 'o']]),
    hi: spans(32, 32, [
      ...Array.from({ length: 8 }, (_, i) => [10 + i, 6, 7, 'h'] as const), ...Array.from({ length: 8 }, (_, i) => [10 + i, 24, 25, 'h'] as const),
      [17, 13, 18, 'n'], [17, 6, 8, 'h'], [17, 23, 25, 'h'],
      [18, 6, 13, 'h'], [18, 18, 25, 'h'], [19, 6, 14, 'h'], [19, 17, 25, 'h'],
      [20, 6, 25, 'h'], [21, 6, 25, 'h'], [21, 9, 10, 'H'], [22, 7, 24, 'h'], [22, 20, 21, 'H'], [23, 7, 24, 'h'],
      [24, 8, 23, 'h'], [25, 9, 22, 'n'], [26, 9, 9, 'o'], [26, 10, 21, 'n'], [26, 22, 22, 'o'], [27, 10, 21, 'o'],
    ]),
  },
}

/**
 * A beard drawn for a fine head: the hand-drawn 2x grid, or at 3x and finer the 1x grid upscaled, where stubble keeps
 * every other pixel like the 2x stubble does (a solid k x k block per art pixel reads as a beard, not a shadow).
 */
function fineBeard(beard: { lo: string[]; hi: string[] }, k: number): string[] | undefined {
  if (k === 2) return beard.hi
  if (k < 3) return undefined
  const grid = upscaleGrid(beard.lo, k)
  return beard === BEARDS[3] ? grid.map((row, y) => [...row].map((c, x) => (c === 'x' && (x + y) % 2 === 0 ? 'x' : c === 'x' ? '.' : c)).join('')) : grid
}

// A headscarf over the bare head: crown, both sides (ears hidden) and a drape under the chin over the shoulders.
const SCARF = [
  '....oooooooo....',
  '..ooFFffffffoo..',
  '.oFFffffffffffgo',
  'oFfffffffffffffo',
  'oFff........ffgo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFfg........gffo',
  'oFffggggggggfffo',
  'oFFfffffffffffgo',
  '.oFfffffffffffo.',
  '..offffffffffo..',
  '...offffffffo...',
  '....oooooooo....',
]

const HEADSET = [
  '...oooooooooo...',
  '..o..........o..',
  '.o............o.',
  '.o............o.',
  '.o............o.',
  'oKo..........oKo',
  'oKL..........LKo',
  'oKL..........LKo',
  'oKo..........oKo',
  '.oKKK...........',
  '....oL..........',
]
const PENCIL = spans(16, 8, [[0, 14, 14, 'r'], [1, 14, 14, 'Y'], [2, 14, 14, 'Y'], [3, 14, 14, 'Y'], [4, 14, 14, 'y'], [5, 14, 14, 'o'], [1, 15, 15, 'o'], [2, 15, 15, 'o'], [3, 15, 15, 'o'], [4, 15, 15, 'o']])

function drawFace(pt: Painter, tint: Tint, k: number, stage: 'under' | 'over') {
  const face = tint.face
  if (!face) return
  const { origin } = face
  const hair = hex(HAIR_COLORS[face.hair])
  const [skin, skinShadow, blush] = skinPalette(SKIN_COLORS[(tint.skin ?? 1) - 1])
  if (stage === 'over') {
    const pal: Palette = { o: INK, K: [52, 58, 70], L: [120, 132, 150], Y: [236, 196, 84], y: [246, 214, 160], r: CORAL }
    if (face.accessory === 1) paintGrid(pt, HEADSET, origin.x, origin.y - 1, pal, k)
    if (face.accessory === 2) paintGrid(pt, PENCIL, origin.x, origin.y + 2, pal, k)
    return
  }
  // brows: thicker or thinner than the drawn ones (1x: row 5, columns 5-6 and 9-10; fine heads: faceGeometry)
  if (face.brows) {
    const ox = origin.x * k, oy = origin.y * k
    if (k > 1) {
      const { browY, left, right } = faceGeometry(k)
      if (face.brows === 1) {
        for (let x = left[0] - 1; x <= left[1]; x += 1) { pt.put(ox + x, oy + browY - 1, hair); pt.put(ox + x, oy + browY, hair) }
        for (let x = right[0]; x <= right[1] + 1; x += 1) { pt.put(ox + x, oy + browY - 1, hair); pt.put(ox + x, oy + browY, hair) }
      }
      if (face.brows === 2) for (const x of [left[0], right[1]]) pt.put(ox + x, oy + browY, skin)
    } else {
      if (face.brows === 1) { pt.put(ox + 4, oy + 5, hair); pt.put(ox + 11, oy + 5, hair) }
      if (face.brows === 2) { pt.put(ox + 5, oy + 5, skin); pt.put(ox + 10, oy + 5, skin) }
    }
  }
  if (face.beard) {
    const beard = BEARDS[face.beard]
    const pal: Palette = { o: INK, h: hair, H: mix(hair, WHITE, 0.22), n: shade(hair, 0.82), x: mix(skin, hair, 0.5) }
    paintGrid(pt, beard.lo, origin.x, origin.y, pal, k, fineBeard(beard, k), { x: [skin, skinShadow, blush], h: [skin, skinShadow, blush, INK], n: [skin, skinShadow, blush, INK, hex('#c97a55')] })
  }
  if (face.scarf) {
    const base = hex(SCARF_COLORS[face.scarf - 1])
    paintGrid(pt, SCARF, origin.x, origin.y, { o: INK, f: base, F: mix(base, WHITE, 0.22), g: shade(base, 0.76) }, k)
  }
}

// ---------------------------------------------------------------- glasses
const GOLD: RGB = [201, 161, 59]
function drawGlasses(pt: Painter, tint: Tint, k: number) {
  const at = tint.glasses
  if (!at) return
  const frame = tint.frame ?? 0
  const color = frame === 2 ? GOLD : INK
  const gx = at.x * k, gy = (at.y + 5) * k
  const rect = (x: number, y: number, w: number, h: number, c: RGB) => { for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) pt.put(x + i, y + j, c) }
  if (k > 1 && frame === 1) {
    // thick frames: two physical pixels, drawn round the thin shape so the eyes stay clear
    rect(gx + 4 * k - 1, gy - 1, 8 * k + 2, 2, color)
    rect(gx + 4 * k - 1, gy + 3 * k - 1, 3 * k + 1, 2, color)
    rect(gx + 9 * k, gy + 3 * k - 1, 3 * k + 1, 2, color)
    rect(gx + 4 * k - 1, gy - 1, 2, 3 * k + 2, color)
    rect(gx + 12 * k - 1, gy - 1, 2, 3 * k + 2, color)
    return
  }
  if (k > 1) {
    // thin frames: one physical pixel, same shape as the 1x glasses (outer sides, rails, open inner sides)
    if (frame === 3) { rect(gx + 4 * k + 1, gy + 1, 3 * k - 1, 3 * k - 2, [42, 52, 64]); rect(gx + 9 * k, gy + 1, 3 * k - 1, 3 * k - 2, [42, 52, 64]); pt.put(gx + 4 * k + 2, gy + 1, [160, 176, 196]); pt.put(gx + 9 * k + 1, gy + 1, [160, 176, 196]) }
    rect(gx + 4 * k, gy, 8 * k, 1, color)                       // top rails and bridge
    rect(gx + 4 * k, gy + 3 * k - 1, 3 * k, 1, color)           // bottom rails
    rect(gx + 9 * k, gy + 3 * k - 1, 3 * k, 1, color)
    rect(gx + 4 * k, gy, 1, 3 * k, color)                       // outer sides
    rect(gx + 12 * k - 1, gy, 1, 3 * k, color)
    return
  }
  for (const x0 of [4, 8]) {
    for (let dx = 0; dx < 4; dx += 1) {
      for (let dy = 0; dy < 3; dy += 1) {
        // outer sides and top/bottom rails; the inner sides stay open except for the bridge on the top row (thick frames close them)
        const inner = x0 === 4 ? dx === 3 : dx === 0
        const edge = dy === 0 || dy === 2 || (dx === (x0 === 4 ? 0 : 3))
        const lens = frame === 3 && dy === 1 && !inner && !edge
        if ((edge && (frame === 1 || !(inner && dy > 0))) || lens) rect((at.x + x0 + dx) * k, (at.y + 5 + dy) * k, k, k, lens ? [42, 52, 64] : color)
      }
    }
  }
}

// ---------------------------------------------------------------- torso: garment type and chest accessories
const GARMENT = [SOURCE_OUTFIT[0], SOURCE_OUTFIT[1], SOURCE_OUTFIT[2], hex('#f3eee5'), hex('#e59b74'), hex('#c97a55')]
const CREAM = hex('#f3eee5'), TIE = hex('#c97a55')

/** Draws the chosen garment in the generator's source colours (so recolouring and patterns still apply), only over garment pixels. */
function drawTop(pt: Painter, top: NonNullable<Tint['top']>, k: number) {
  const native = top.style === 'f' ? 1 : 0
  if (top.kind === native) return
  const cx = top.origin.x + 8, t = top.origin.y - 7 // the torso's own anchor (FOUNDER_X, FOUNDER_Y in the generator)
  const x0 = (cx - 16) * k, x1 = (cx + 16) * k, y0 = (t + 20) * k, y1 = (t + 45) * k
  const onGarment = (x: number, y: number) => GARMENT.some((c) => same(pt.get(x, y), c))
  // erase the drawn tie, collar or blouse: back to plain fabric
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) if (onGarment(x, y) && !same(pt.get(x, y), SOURCE_OUTFIT[1]) && !same(pt.get(x, y), SOURCE_OUTFIT[2])) pt.put(x, y, SOURCE_OUTFIT[0])
  const rect = (lx: number, ly: number, lw: number, lh: number, c: RGB) => {
    for (let y = Math.round(ly * k); y < Math.round((ly + lh) * k); y += 1) for (let x = Math.round(lx * k); x < Math.round((lx + lw) * k); x += 1) if (onGarment(x, y)) pt.put(x, y, c)
  }
  // a V opening from half-width `half` at row `from` closing at row `to` (centred on the tie column)
  const vee = (half: number, from: number, to: number, c: RGB, edge?: RGB) => {
    for (let y = from * k; y < to * k; y += 1) {
      const w = half * (1 - (y / k - from) / (to - from))
      const a = Math.round((cx + 0.5 - w) * k), b = Math.round((cx + 0.5 + w) * k)
      for (let x = a; x < b; x += 1) if (onGarment(x, y)) pt.put(x, y, c)
      if (edge) for (const x of [a - 1, a - 2, b, b + 1].slice(0, k === 1 ? 4 : 4)) if (onGarment(x, y) && (k > 1 || x === a - 1 || x === b)) pt.put(x, y, edge)
    }
  }
  const line = k > 1 ? 1 / k : 1
  switch (top.kind) {
    case 0: // shirt and tie
      rect(cx - 5, t + 21, 3, 2, CREAM); rect(cx + 3, t + 21, 3, 2, CREAM); rect(cx - 1, t + 23, 3, 13, TIE)
      break
    case 1: // blouse
      vee(5, t + 21, t + 30, CREAM); rect(cx - 1, t + 29, 3, 2, hex('#e59b74'))
      break
    case 2: // open-collar shirt with a button placket
      rect(cx - 5, t + 21, 3, 2, CREAM); rect(cx + 3, t + 21, 3, 2, CREAM); vee(2, t + 21, t + 24, SOURCE_SKIN[0])
      rect(cx + 0.5 - line / 2, t + 24, line, 20, SOURCE_OUTFIT[2])
      for (const y of [t + 27, t + 32, t + 37]) rect(cx, y, 1, 1, CREAM)
      break
    case 3: // sweater: round knitted neck and hem
      rect(cx - 4, t + 21, 9, 1, SOURCE_OUTFIT[2]); rect(cx - 3, t + 22, 7, 1, SOURCE_OUTFIT[1])
      for (let x = cx - 15; x <= cx + 15; x += 1) rect(x, t + 42, 1, 1.5, (x & 1) ? SOURCE_OUTFIT[2] : SOURCE_OUTFIT[1])
      break
    case 4: // jacket over an open shirt
    case 5: // suit: jacket, white shirt and tie (a woman's two-piece: jacket over a blouse, no tie)
      vee(4.5, t + 21, t + 32, CREAM, SOURCE_OUTFIT[2])
      if (top.kind === 5 && top.style === 'm') { rect(cx - 0.5, t + 22, 2, 1, TIE); rect(cx - 0.5, t + 23, 2, 8, TIE) }
      for (const y of [t + 34, t + 38]) rect(cx, y, 1, 1, SOURCE_OUTFIT[2])
      rect(cx + 5, t + 27, 3, 1, top.kind === 5 ? CREAM : hex('#e59b74'))
      break
  }
}

function drawTorsoAccessory(pt: Painter, top: NonNullable<Tint['top']>, k: number) {
  const cx = top.origin.x + 8, t = top.origin.y - 7
  const dot = (lx: number, ly: number, c: RGB, size = 1) => { for (let i = 0; i < size * k; i += 1) for (let j = 0; j < size * k; j += 1) pt.put(Math.round(lx * k) + i, Math.round(ly * k) + j, c) }
  const thin = (lx: number, ly: number, c: RGB) => { if (k === 1) dot(lx, ly, c); else pt.put(Math.round(lx * k), Math.round(ly * k), c) }
  switch (top.accessory) {
    case 3: { // lanyard and ID card
      const strap: RGB = [196, 72, 72]
      for (let s = 0; s <= 1; s += 1 / (8 * k)) { thin(cx - 3.5 + s * 3, t + 21 + s * 9, strap); thin(cx + 4.5 - s * 3, t + 21 + s * 9, strap) }
      for (let y = 0; y < 6; y += 1) for (let x = 0; x < 5; x += 1) dot(cx - 1.5 + x, t + 30 + y, y === 0 || y === 5 || x === 0 || x === 4 ? INK : y === 1 ? [106, 138, 176] : y === 3 && x > 0 && x < 4 ? [160, 170, 180] : WHITE)
      break
    }
    case 4: // pearl necklace
      for (const [dx, dy] of [[-4, 21.5], [-3, 23], [-1.5, 24], [0.5, 24.5], [2.5, 24], [4, 23], [5, 21.5]] as const) {
        const x = Math.round((cx + dx - 0.5) * k), y = Math.round((t + dy) * k)
        dot(cx + dx - 0.5, t + dy, k > 1 ? [214, 206, 194] : [196, 188, 176])
        if (k > 1) { pt.put(x, y, [255, 255, 255]); pt.put(x + k - 1, y + k - 1, [150, 142, 132]) }
      }
      break
    case 5: { // gold badge with ribbons
      const g: RGB = GOLD, gl: RGB = [240, 208, 110], gd: RGB = [150, 112, 32]
      for (let y = 0; y < 3; y += 1) for (let x = 0; x < 3; x += 1) dot(cx + 5 + x, t + 27 + y, (x === 0 && y === 0) ? gl : (x === 2 || y === 2) ? gd : g)
      dot(cx + 5, t + 30, CORAL); dot(cx + 7, t + 30, CORAL)
      break
    }
  }
}

/**
 * Loads a sprite into a canvas, lets `edit` rewrite its pixels, and returns the result as a PNG data URL, decoded so it
 * can replace the file in one frame. Anything that fails gives the file itself: no canvas (or no DOM), a load error, a
 * throw while painting, or WebKit's empty "data:," when it is out of canvas memory (that one would draw nothing).
 */
function paintImage(src: string, edit: (data: ImageData, width: number) => void): Promise<string> {
  return new Promise<string>((resolve) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') { resolve(src); return }
    const image = new Image()
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(src); return }
        ctx.drawImage(image, 0, 0)
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
        edit(data, canvas.width)
        ctx.putImageData(data, 0, 0)
        const url = canvas.toDataURL('image/png')
        resolve(url.startsWith('data:image/png') ? url : src)
      } catch {
        resolve(src)
      }
    }
    image.onerror = () => resolve(src)
    image.src = src
  }).then((url) => (url === src ? url : decoded(url)))
}

/** Waits until the browser has decoded an image URL, so swapping an <img> to it never shows an empty frame. */
function decoded(url: string): Promise<string> {
  const image = new Image()
  image.src = url
  return image.decode().then(() => url, () => url)
}

function render(src: string, tint: Tint): Promise<string> {
  // the layer's resolution and where its crop sits on the canvas: every look part is drawn at canvas positions
  const art = artOfUrl(src)
  const k = art?.res ?? 1
  const ox = (art?.rect.x ?? 0) * k, oy = (art?.rect.y ?? 0) * k
  return paintImage(src, (data, width) => {
    const pt = painter(data, ox, oy)
    if (tint.top) drawTop(pt, tint.top, k)
    const map = pairs(tint)
    const px = data.data
    const base = tint.outfit !== undefined ? hex(OUTFIT_COLORS[tint.outfit]) : WHITE
    const fabric = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11 > 190 ? INK : WHITE
    const patternIndex = tint.pattern !== undefined ? tint.pattern - 1 : tint.outfit !== undefined ? Math.min(tint.outfit, 5) : -1
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue
      for (const [from, to] of map) {
        if (px[i] === from[0] && px[i + 1] === from[1] && px[i + 2] === from[2]) {
          let color = to
          if (from === SOURCE_OUTFIT[0] && patternIndex >= 0 && tint.patternOrigin) {
            const x = (i / 4) % width + ox - (tint.patternOrigin.x - 30) * k
            const y = Math.floor(i / 4 / width) + oy - tint.patternOrigin.y * k
            const amount = outfitPattern(patternIndex, x, y, k)
            if (amount) color = mix(to, fabric, amount)
          }
          px[i] = color[0]; px[i + 1] = color[1]; px[i + 2] = color[2]
          break
        }
      }
    }
    if (!tint.face?.scarf) drawHairstyle(pt, tint, k)
    drawFace(pt, tint, k, 'under')
    drawGlasses(pt, tint, k)
    drawFace(pt, tint, k, 'over')
    if (tint.top) drawTorsoAccessory(pt, tint.top, k)
  })
}

export function prepareTinted(src: string, tint: Tint): Promise<string> {
  const key = `${src}|${JSON.stringify(tint)}`
  const ready = cache.get(key)
  if (ready) return Promise.resolve(ready)
  let job = pending.get(key)
  if (!job) {
    job = render(src, tint).then((url) => {
      if (url !== src) remember(key, url)
      pending.delete(key)
      return url
    }, () => {
      pending.delete(key)
      return src
    })
    pending.set(key, job)
  }
  return job
}

/**
 * What a tinted layer shows right now (pure, so it can be tested without a DOM): the tinted copy when it is ready, else
 * the previous tinted copy while a new one renders, else the art file itself at its set and rect (same size, so no
 * layout shift). A tint that never finishes or fails leaves the file in place for good: a head in default colours is
 * better than a seated body without one. Null only when there is no source at all.
 */
export function tintedSource(src: string, ready: string | undefined, previous: string | null): string | null {
  return ready ?? previous ?? (src || null)
}

/** The recoloured data URL of a sprite layer, falling back as `tintedSource` says while it renders or if it fails. */
export function useTinted(src: string, tint: Tint): string | null {
  const key = `${src}|${JSON.stringify(tint)}`
  const [, setTick] = useState(0)
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (!src || cache.has(key)) return
    let alive = true
    prepareTinted(src, tint).then((url) => {
      if (!alive || url === src) return // a failed render: the art file stays
      last.current = url
      setTick((n) => n + 1)
    }, () => undefined)
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const ready = cache.get(key)
  if (ready) last.current = ready
  return tintedSource(src, ready, last.current)
}

/** A sprite layer with the character's colours applied (placed by the caller's style). */
export function TintedLayer({ src, tint, className = '', style, art }: { src: string; tint: Tint; className?: string; style?: React.CSSProperties; art?: string }) {
  const url = useTinted(src, tint)
  return url ? <img className={`office-scene__layer ${className}`.trim()} src={url} alt="" draggable={false} style={style} data-art={art} /> : null
}

/** A plain <img> variant for avatars (positioned by the caller). */
export function TintedImg({ src, tint, style, className }: { src: string; tint: Tint; style: React.CSSProperties; className?: string }) {
  // Nothing to recolour (Tekir Abi): show the sprite file itself instead of waiting on a canvas copy, which iOS could leave blank.
  const plain = Object.keys(tint).length === 0
  const tinted = useTinted(plain ? '' : src, tint)
  const url = plain ? src : tinted
  return url ? <img className={className} src={url} alt="" draggable={false} style={style} /> : null
}

// ---------------------------------------------------------------- palette themes: room, furniture and decor layers
// Only the current theme's canvases of the current art resolution are kept: when the theme changes, or the scene moves
// to another art set (zoom, another screen), the other copies are dropped. The default theme never comes here (its
// layers are the art files themselves), so it costs no canvas and no memory.
const sceneCache = new Map<string, string>()
const scenePending = new Map<string, Promise<string>>()
const remappers = new Map<ThemeId, ReturnType<typeof sceneRemap>>()
const sceneKey = (themeId: ThemeId, src: string) => `${themeId}|${src}`
let sceneRes = 0
subscribeTheme(() => {
  const keep = `${currentThemeId()}|`
  for (const key of [...sceneCache.keys()]) if (!key.startsWith(keep)) sceneCache.delete(key)
})
/** A themed copy of a layer of another resolution is no longer shown once a new set is being painted. */
function keepSceneRes(src: string) {
  const res = artOfUrl(src)?.res ?? 1
  if (res === sceneRes) return
  sceneRes = res
  for (const key of [...sceneCache.keys()]) if ((artOfUrl(key.slice(key.indexOf('|') + 1))?.res ?? 1) !== res) sceneCache.delete(key)
}

/** The layer's exact colours mapped through the theme's palette: colour in, colour out, alpha and every pixel position untouched. */
function renderScene(src: string, themeId: ThemeId): Promise<string> {
  const scene = themeById(themeId).scene
  if (!scene) return Promise.resolve(src)
  let remap = remappers.get(themeId)
  if (!remap) { remap = sceneRemap(scene); remappers.set(themeId, remap) }
  const map = remap
  return paintImage(src, (data) => {
    const px = data.data
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue
      const [r, g, b] = map(px[i], px[i + 1], px[i + 2])
      px[i] = r; px[i + 1] = g; px[i + 2] = b
    }
  })
}

function prepareScene(src: string, themeId: ThemeId): Promise<string> {
  const key = sceneKey(themeId, src)
  const ready = sceneCache.get(key)
  if (ready) return Promise.resolve(ready)
  let job = scenePending.get(key)
  if (!job) {
    keepSceneRes(src)
    job = renderScene(src, themeId).then((url) => {
      scenePending.delete(key)
      if (url !== src && themeId === currentThemeId() && (artOfUrl(src)?.res ?? 1) === sceneRes) sceneCache.set(key, url)
      return url
    })
    scenePending.set(key, job)
  }
  return job
}

/**
 * The art file's URL under the current theme: the file itself for the default theme, else the recoloured copy. While a
 * copy renders, the previous theme's copy stays; on a cold start there is none, so the layer shows the art file itself
 * (same size, so no layout shift) rather than leaving the room empty, and the painted copy replaces it in one frame.
 */
function useSceneSrc(src: string): string {
  const themeId = useThemeId()
  const key = sceneKey(themeId, src)
  const [, setTick] = useState(0)
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (themeId === DEFAULT_THEME_ID || sceneCache.has(key)) return
    let alive = true
    void prepareScene(src, themeId).then((url) => {
      if (!alive) return
      last.current = url // a failed render gives the file itself: better default colours than a missing desk
      setTick((n) => n + 1)
    })
    return () => { alive = false }
  }, [key, src, themeId])
  if (themeId === DEFAULT_THEME_ID) return src
  const ready = sceneCache.get(key)
  if (ready) last.current = ready
  return ready ?? last.current ?? src
}

/** A room, furniture or decor layer (a cropped art file) in the current palette theme. */
export function SceneImg({ src, className = '', style, art }: { src: string; className?: string; style?: React.CSSProperties; art?: string }) {
  return <img className={className} src={useSceneSrc(src)} alt="" draggable={false} style={style} data-art={art} />
}
