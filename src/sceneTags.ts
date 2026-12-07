/**
 * Where name tags and mood bubbles sit. Tags are drawn at a fixed screen size (the scale only multiplies canvas
 * positions), so a tag near the edge of a cropped scene (a 390 px office on a 360 px phone) must be pushed inward in
 * canvas pixels, and tags that would overlap are lifted above each other. Pure functions; OfficeScene applies them.
 */
import { pixelOffset, type Pos } from './layout'
import type { SceneFit } from './sceneFit'

/** The first name: what people's tags show. */
export const firstName = (name?: string): string => (name ?? '').trim().split(/\s+/)[0]
/** Screen pixels a tag showing this text takes up (6 px per letter plus padding; a little generous on purpose). */
export const tagWidth = (text: string): number => text.length * 6 + 6
/** Screen pixels of a mood bubble's emoji. */
export const MOOD_WIDTH = 18
const EDGE_GAP = 1 // canvas pixels kept between a tag and the edge of the window

/**
 * Whole canvas pixels to shift a box of `screenWidth` screen pixels, centred on canvas x `cx`, so it stays inside the
 * visible window. A box that travels `travel` canvas pixels to the right (a walker's tea round) stays inside at both ends.
 */
export function insideWindow(cx: number, screenWidth: number, fit: SceneFit, travel = 0): number {
  const half = screenWidth / 2 / fit.scale
  const low = fit.x + half + EDGE_GAP
  const high = fit.x + fit.w - half - EDGE_GAP
  const right = Math.max(0, cx + Math.max(travel, 0) - high)
  const left = Math.max(0, low - (cx + Math.min(travel, 0)))
  return Math.round(left - right)
}

export interface TagItem { id: string; name: string; pos: Pos; mood: boolean }
export interface TagPlacement {
  /** Canvas pixels to move the tag sideways (kept inside the window). */
  dx: number
  /** Canvas pixels to lift it (kept clear of the tags in front of it). */
  dy: number
  /** Canvas pixels to move the mood bubble sideways. */
  moodDx: number
}

/**
 * `head` is the sprite origin of the floor; the tag centres 8 px right of it and 3 px above, the mood bubble 21 px right.
 * Deterministic: people are processed top-to-bottom, left-to-right.
 */
export function placeTags(head: { x: number; y: number }, fit: SceneFit, items: TagItem[]): Record<string, TagPlacement> {
  const k = 1 / fit.scale // canvas pixels per screen pixel
  const height = 12 * k
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = []
  const out: Record<string, TagPlacement> = {}
  const boxes = items.map((item) => {
    const { x, y } = pixelOffset(item.pos)
    const cx = head.x + 8 + x
    const dx = insideWindow(cx, tagWidth(firstName(item.name)), fit)
    const moodDx = item.mood ? insideWindow(head.x + 21 + x, MOOD_WIDTH, fit) : 0
    return { id: item.id, cx: cx + dx, dx, moodDx, y: head.y - 3 + y, w: tagWidth(firstName(item.name)) * k }
  }).sort((a, b) => a.y - b.y || a.cx - b.cx)
  for (const b of boxes) {
    let dy = 0
    for (let guard = 0; guard < 8; guard += 1) {
      const box = { x0: b.cx - b.w / 2, x1: b.cx + b.w / 2, y0: b.y + dy - height, y1: b.y + dy }
      const hit = placed.find((o) => box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0)
      if (!hit) { placed.push(box); break }
      dy = hit.y0 - b.y - 1 // lift just above the label in the way
    }
    out[b.id] = { dx: b.dx, dy, moodDx: b.moodDx }
  }
  return out
}
