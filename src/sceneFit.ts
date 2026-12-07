/**
 * How an office canvas is shown on screen: always at a whole number of DEVICE pixels per art pixel, so every art
 * pixel covers the same number of physical pixels (docs/dev/PIXEL_ART.md). On a DPR 3 phone 4 device pixels per art
 * pixel is 1.333 CSS pixels and is still perfectly crisp. No React or DOM here; OfficeScene measures and calls `sceneFit`.
 */

/** The art levels with a room of their own; the headquarters (5) shares floor 4's canvas size, and the software and branch offices are drawn on the level-4 canvas. */
export type ArtLevel = 1 | 2 | 3 | 4 | 5

/** Logical canvas size of each level; every layer of a level is this size (2x-stored art is drawn at half size). */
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

/** Stored pixels per art pixel of the art sets tools/pixel draws (1x in assets/, 2x in assets/x2/, 3x in assets/x3/). */
export type ArtRes = 1 | 2 | 3
export const ART_RESOLUTIONS: readonly ArtRes[] = [3, 2, 1]

/**
 * The finest art set whose stored pixel covers a whole number of device pixels at this device scale: the largest
 * resolution that divides it (6 -> 3, 4 -> 2, 3 -> 3, 5 or 7 -> 1). The scale is chosen for size alone; the set follows it.
 */
export function pickResolution(deviceScale: number): ArtRes {
  const scale = Math.max(1, Math.round(deviceScale))
  return ART_RESOLUTIONS.find((res) => scale % res === 0) ?? 1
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
 * of device pixels and no set makes the scene smaller.
 */
export function sceneFit(level: ArtLevel, availableWidth: number, availableHeight = Number.POSITIVE_INFINITY, devicePixelRatio = 1): SceneFit {
  const view = VIEW[level]
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const deviceWidth = Math.floor(availableWidth * dpr + 1e-6)
  const byWidth = Math.floor(deviceWidth / view.minW)
  const byHeight = Math.floor((availableHeight * dpr + 1e-6) / view.h)
  // Never below 1 CSS pixel per art pixel (the old floor): a narrow screen crops the room instead of shrinking it.
  const minimum = Math.max(1, Math.ceil(dpr - 1e-6))
  const deviceScale = Math.max(minimum, Math.min(byWidth, byHeight))
  const w = Math.max(1, Math.min(view.w, Math.floor(deviceWidth / deviceScale)))
  const offsetDevice = Math.max(0, Math.floor((deviceWidth - w * deviceScale) / 2))
  return { deviceScale, res: pickResolution(deviceScale), dpr, scale: deviceScale / dpr, x: view.x + Math.floor((view.w - w) / 2), y: view.y, w, h: view.h, offset: offsetDevice / dpr }
}

/**
 * How a sprite outside the scene (portraits, busts) is drawn: the requested CSS pixels per art pixel rounded to the
 * nearest whole number of device pixels, never below 1, and the art set that divides it. A requested 2 on a DPR 2.625
 * screen becomes 5 device pixels (1.905 CSS px, the 1x set) instead of a blurry 5.25; on DPR 3 it is 6 (the 3x set).
 */
export function spriteFit(requested: number, devicePixelRatio: number): { scale: number; res: ArtRes } {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const device = Math.max(1, Math.round(requested * dpr))
  return { scale: device / dpr, res: pickResolution(device) }
}
