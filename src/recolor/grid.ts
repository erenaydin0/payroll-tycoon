/** Symbol grids drawn into a layer's pixels: the generator's upscaling rules and a painter over ImageData. */
import type { RGB } from './colors'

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

export type Painter = { get: (x: number, y: number) => RGB | null; put: (x: number, y: number, c: RGB | null) => void }

/**
 * Reads and writes a cropped layer in the physical pixels of its whole canvas: (ox, oy) is where the crop starts, so
 * everything drawn at canvas positions (hair, glasses, garments) lands in the right place; outside the crop is ignored.
 */
export function painter(data: ImageData, ox = 0, oy = 0): Painter {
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

export const same = (a: RGB | null, b: RGB) => !!a && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
export type Palette = Record<string, RGB | null>

/**
 * Paints a symbol grid of art pixels at the layer's resolution k: upscaled like the generator's figures (EPX at 2,
 * Scale3x at 3, EPX corners at 5 and 7), unless `fine` gives the grid already drawn in physical pixels for this k. '.' is left alone, '_'
 * clears; `onlyOver` limits a symbol to pixels of given colours.
 */
export function paintGrid(pt: Painter, rows: readonly string[], ox: number, oy: number, pal: Palette, k: number, fine?: readonly string[], onlyOver?: Record<string, RGB[]>) {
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
export function spans(w: number, h: number, list: readonly (readonly [number, number, number, string])[]): string[] {
  const g = Array.from({ length: h }, () => Array<string>(w).fill('.'))
  for (const [y, a, b, ch] of list) for (let x = a; x <= b; x += 1) if (y >= 0 && y < h && x >= 0 && x < w) g[y][x] = ch
  return g.map((r) => r.join(''))
}
