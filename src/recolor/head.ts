/** The head layer's look parts drawn over the sprite: hairstyle, brows, beard, headscarf, head accessories, glasses. */
import { HAIR_COLORS, SCARF_COLORS, SKIN_COLORS } from '../look'
import { CORAL, GOLD, INK, WHITE, hex, mix, shade, skinPalette, type RGB, type Tint } from './colors'
import { faceGeometry, paintGrid, upscaleGrid, type Painter, type Palette } from './grid'
import { BEARDS, HAIR_CROWNS, HAIR_EXTRAS, HEADSET, PENCIL, SCARF } from './sprites'

export function drawHairstyle(pt: Painter, tint: Tint, k: number) {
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

export function drawFace(pt: Painter, tint: Tint, k: number, stage: 'under' | 'over') {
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

export function drawGlasses(pt: Painter, tint: Tint, k: number) {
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
