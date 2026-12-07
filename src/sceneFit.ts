/**
 * How an office canvas is shown on screen: always at a whole number of DEVICE pixels per art pixel, so every art
 * pixel covers the same number of physical pixels (docs/dev/PIXEL_ART.md). On a DPR 3 phone 4 device pixels per art
 * pixel is 1.333 CSS pixels and is still perfectly crisp. No React or DOM here; OfficeScene measures and calls `sceneFit`.
 */

/** The art levels with a room of their own; the headquarters (5) shares floor 4's canvas size, and the software and branch offices are drawn on the level-4 canvas. */
export type ArtLevel = 1 | 2 | 3 | 4 | 5

/** Logical canvas size of each level, in art pixels (each layer is a crop of it, placed by its rect). */
export const CANVAS: Record<ArtLevel, { w: number; h: number }> = { 1: { w: 240, h: 182 }, 2: { w: 290, h: 210 }, 3: { w: 346, h: 242 }, 4: { w: 390, h: 260 }, 5: { w: 390, h: 260 } }

/**
 * The part of each canvas worth showing: the room's drawn area plus a 2 px margin (x, y, w, h), and `minW`, the
 * narrowest slice that still shows everything that matters (the room minus about 10 px of outer wall on each side).
 * Measured from the room layers' opaque pixels (S1 x 24..217 y 14..179, S2 x 6.5..274 y 0.5..202.5, S3 x 6..339 y 0..235, S4..S7 x 6..383 y 0..257;
 * the 64 px walls added 22 rows on top of every canvas, so the windows only grew taller).
 */
export const VIEW: Record<ArtLevel, { x: number; y: number; w: number; h: number; minW: number }> = {
  1: { x: 22, y: 12, w: 196, h: 168, minW: 176 },
  2: { x: 4, y: 0, w: 272, h: 204, minW: 252 },
  3: { x: 4, y: 0, w: 336, h: 236, minW: 316 },
  4: { x: 4, y: 0, w: 380, h: 258, minW: 360 },
  5: { x: 4, y: 0, w: 380, h: 258, minW: 360 }, // S7_Room has the same opaque bounds as S4_Room
}

/** Stored pixels per art pixel of the art sets tools/pixel draws (1x in assets/, 2x in assets/x2/, ... 7x in assets/x7/). */
export type ArtRes = 1 | 2 | 3 | 5 | 7

/**
 * The sets each level is drawn at, finest first (tools/pixel/generate_assets.py `SETS`). Floors 1 and 2 also have 5x and
 * floor 1 7x: phones that fit them at 5 or 7 device px per art px (360-430 px wide at DPR 3, Android 2.75 to 4) would
 * otherwise get the 1x set. Portraits and busts go with floor 1.
 */
export const ART_SETS: Record<ArtLevel, readonly ArtRes[]> = { 1: [7, 5, 3, 2, 1], 2: [5, 3, 2, 1], 3: [3, 2, 1], 4: [3, 2, 1], 5: [3, 2, 1] }

/**
 * The finest art set of the level whose stored pixel covers a whole number of device pixels at this device scale: the
 * largest of its resolutions that divides it (floor 1: 7 -> 7, 6 -> 3, 5 -> 5, 4 -> 2; floor 3: 4 -> 2, 3 -> 3, 5 -> 1).
 */
export function pickResolution(deviceScale: number, level: ArtLevel = 1): ArtRes {
  const scale = Math.max(1, Math.round(deviceScale))
  return ART_SETS[level].find((res) => scale % res === 0) ?? 1
}

/**
 * The scale itself when a set finer than 1x divides it, else the nearest smaller scale that has one (floor 2 at 7 -> 6,
 * floor 3 at 5 -> 4, 11 -> 10). 1x stays only for a scale of 1: a phone never gets the coarse set because its scale
 * happened to be prime for that floor.
 */
export function withFineSet(deviceScale: number, level: ArtLevel): number {
  for (let scale = Math.max(1, Math.round(deviceScale)); scale > 1; scale -= 1) if (pickResolution(scale, level) > 1) return scale
  return 1
}

export interface SceneFit {
  /** Device pixels per canvas (art) pixel: a whole number, at least 1. The unit everything else derives from. */
  deviceScale: number
  /** The art set drawn at this scale (`pickResolution`): each stored pixel is `deviceScale / res` whole device pixels. */
  res: ArtRes
  /** The device pixel ratio the fit was made for (a sane positive number). */
  dpr: number
  /** CSS pixels per canvas pixel (`deviceScale / dpr`): a whole number of device pixels, not necessarily of CSS pixels. */
  scale: number
  /** The visible window of the canvas, in canvas pixels. */
  x: number
  y: number
  w: number
  h: number
  /** CSS pixels from the left of the available box to the stage: whole device pixels, so the stage stays on the grid. */
  offset: number
}

/**
 * The largest whole number of device pixels per canvas pixel at which the level's essential slice fits the available
 * box (CSS pixels), and the window of the canvas shown at that scale. When the box is narrower than the full view (a
 * 390 px office on a 360 px phone), the view is cropped symmetrically, never shrunk to a fractional device scale; the
 * height never crops. The art set is picked afterwards (`pickResolution`), so a stored pixel is always a whole number
 * of device pixels. Only when no set finer than 1x divides the scale is it stepped down to one that has a set
 * (`withFineSet`; with the 5x and 7x sets of floors 1 and 2 that is rare, see src/sceneFit.test.ts).
 */
export function sceneFit(level: ArtLevel, availableWidth: number, availableHeight = Number.POSITIVE_INFINITY, devicePixelRatio = 1): SceneFit {
  const view = VIEW[level]
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const deviceWidth = Math.floor(availableWidth * dpr + 1e-6)
  const byWidth = Math.floor(deviceWidth / view.minW)
  const byHeight = Math.floor((availableHeight * dpr + 1e-6) / view.h)
  // Never below 1 CSS pixel per art pixel (the old floor): a narrow screen crops the room instead of shrinking it.
  const minimum = Math.max(1, Math.ceil(dpr - 1e-6))
  const deviceScale = withFineSet(Math.max(minimum, Math.min(byWidth, byHeight)), level)
  const w = Math.max(1, Math.min(view.w, Math.floor(deviceWidth / deviceScale)))
  const offsetDevice = Math.max(0, Math.floor((deviceWidth - w * deviceScale) / 2))
  return { deviceScale, res: pickResolution(deviceScale, level), dpr, scale: deviceScale / dpr, x: view.x + Math.floor((view.w - w) / 2), y: view.y, w, h: view.h, offset: offsetDevice / dpr }
}

/**
 * How a sprite outside the scene (portraits and busts, drawn from floor 1's sets) is drawn: the requested CSS pixels per
 * art pixel rounded to the nearest whole number of device pixels, never below 1, stepped down like the scene when no
 * finer set divides it, and the art set that divides it. A requested 2 on a DPR 2.625 screen becomes 5 device pixels
 * (1.905 CSS px, the 5x set) instead of a blurry 5.25; on DPR 3 it is 6 (the 3x set), on DPR 3.5 7 (the 7x set).
 */
export function spriteFit(requested: number, devicePixelRatio: number, level: ArtLevel = 1): { scale: number; res: ArtRes } {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const device = withFineSet(Math.max(1, Math.round(requested * dpr)), level)
  return { scale: device / dpr, res: pickResolution(device, level) }
}
