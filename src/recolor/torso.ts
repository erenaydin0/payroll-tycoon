/** The torso layer's look parts: the garment type (in source colours, recoloured afterwards) and chest accessories. */
import { CORAL, GOLD, INK, SOURCE_OUTFIT, SOURCE_SKIN, WHITE, hex, type RGB, type Tint } from './colors'
import { same, type Painter } from './grid'

const GARMENT = [SOURCE_OUTFIT[0], SOURCE_OUTFIT[1], SOURCE_OUTFIT[2], hex('#f3eee5'), hex('#e59b74'), hex('#c97a55')]
const CREAM = hex('#f3eee5'), TIE = hex('#c97a55')

/** Draws the chosen garment in the generator's source colours (so recolouring and patterns still apply), only over garment pixels. */
export function drawTop(pt: Painter, top: NonNullable<Tint['top']>, k: number) {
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

export function drawTorsoAccessory(pt: Painter, top: NonNullable<Tint['top']>, k: number) {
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
