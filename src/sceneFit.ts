/**
 * How an office canvas is shown on screen: always at a whole-number scale, so every art pixel covers the same
 * number of screen pixels (docs/dev/PIXEL_ART.md). No React or DOM here; OfficeScene measures and calls `sceneFit`.
 */

/** The art levels with a room of their own; the headquarters (5) shares floor 4's canvas size, and the software and branch offices are drawn on the level-4 canvas. */
export type ArtLevel = 1 | 2 | 3 | 4 | 5

/** Logical canvas size of each level; every layer of a level is this size (2x-stored art is drawn at half size). */
export const CANVAS: Record<ArtLevel, { w: number; h: number }> = { 1: { w: 240, h: 160 }, 2: { w: 290, h: 188 }, 3: { w: 346, h: 220 }, 4: { w: 390, h: 238 }, 5: { w: 390, h: 238 } }

/**
 * The part of each canvas worth showing: the room's drawn area plus a 2 px margin (x, y, w, h), and `minW`, the
 * narrowest slice that still shows everything that matters (the room minus about 10 px of outer wall on each side).
 * Measured from the room layers' opaque pixels (S1 x 24..216, S2 x 6..274, S3 x 6..338, S4 and S7 x 6..382).
 */
export const VIEW: Record<ArtLevel, { x: number; y: number; w: number; h: number; minW: number }> = {
  1: { x: 22, y: 12, w: 196, h: 146, minW: 176 },
  2: { x: 4, y: 0, w: 272, h: 182, minW: 252 },
  3: { x: 4, y: 0, w: 336, h: 214, minW: 316 },
  4: { x: 4, y: 0, w: 380, h: 236, minW: 360 },
  5: { x: 4, y: 0, w: 380, h: 236, minW: 360 }, // S7_Room has the same opaque bounds as S4_Room
}

export interface SceneFit {
  /** Screen pixels per canvas pixel: a whole number, at least 1. */
  scale: number
  /** The visible window of the canvas, in canvas pixels. */
  x: number
  y: number
  w: number
  h: number
}

/**
 * The largest whole-number scale at which the level's essential slice fits the available box, and the window of
 * the canvas shown at that scale. When the box is narrower than the full view (a 390 px office on a 360 px phone),
 * the view is cropped symmetrically, never shrunk to a fractional scale; the height never crops.
 */
export function sceneFit(level: ArtLevel, availableWidth: number, availableHeight = Number.POSITIVE_INFINITY): SceneFit {
  const view = VIEW[level]
  const byWidth = Math.floor(availableWidth / view.minW)
  const byHeight = Math.floor(availableHeight / view.h)
  const scale = Math.max(1, Math.min(byWidth, byHeight))
  const w = Math.max(1, Math.min(view.w, Math.floor(availableWidth / scale)))
  return { scale, x: view.x + Math.floor((view.w - w) / 2), y: view.y, w, h: view.h }
}
