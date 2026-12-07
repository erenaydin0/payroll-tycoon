/**
 * Where the generated pixel art lives and where each piece sits (tools/pixel/generate_assets.py, docs/dev/PIXEL_ART.md).
 * Every file exists at 1x in `assets/`, 2x in `assets/x2/` and 3x in `assets/x3/` with the same name; floors 1 and 2 also
 * at 5x (`assets/x5/`) and floor 1 at 7x (`assets/x7/`) (`ART_SETS` in src/sceneFit.ts).
 * Floor layers are cropped to their opaque bounds; `artRect` says where the crop sits on its floor canvas, in art
 * pixels, and is the same at every resolution. Only the set the screen needs is ever requested.
 */
import type { ArtRes } from '../sceneFit'
import { ART_RECTS } from './artRects'

const ASSETS = `${import.meta.env.BASE_URL}assets/`
const FOLDER: Record<ArtRes, string> = { 1: '', 2: 'x2/', 3: 'x3/', 5: 'x5/', 7: 'x7/' }

/** A layer's place on its canvas in art pixels (busts and the coffee cup: their own canvas, at 0, 0). */
export interface ArtRect { x: number; y: number; w: number; h: number }

/** Every art file stem the generator wrote (`S4_Desk_Basic`, `Bust_Tekir`). */
export const ART_STEMS: readonly string[] = Object.keys(ART_RECTS)

/** URL of an art file (`S4_Desk_Basic`) in the given resolution's folder. */
export function artUrl(stem: string, res: ArtRes): string {
  return `${ASSETS}${FOLDER[res]}PT_PIX_${stem}_v001.png`
}

export function artRect(stem: string): ArtRect {
  const r = ART_RECTS[stem]
  return r ? { x: r[0], y: r[1], w: r[2], h: r[3] } : { x: 0, y: 0, w: 0, h: 0 }
}

/** The stem, resolution and rect of an art URL made by `artUrl` (null for anything else, such as a data URL). */
export function artOfUrl(url: string): { stem: string; res: ArtRes; rect: ArtRect } | null {
  const m = /\/assets\/(?:x([2357])\/)?PT_PIX_(.+)_v001\.png$/.exec(url)
  if (!m || !ART_RECTS[m[2]]) return null
  return { stem: m[2], res: (Number(m[1] ?? 1) as ArtRes), rect: artRect(m[2]) }
}

/** Inline position of a cropped layer inside the scene canvas, whose `--s` is device pixels per art pixel. */
export function rectStyle(rect: ArtRect): { left: string; top: string; width: string; height: string } {
  const px = (n: number) => `calc(var(--s) * ${n}px)`
  return { left: px(rect.x), top: px(rect.y), width: px(rect.w), height: px(rect.h) }
}
