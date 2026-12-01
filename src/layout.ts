/**
 * Where people sit in each office, as tile offsets (du, dv) from the origin desk.
 * Moving one tile along u shifts the sprite by (20, 10) px, along v by (-20, 10) px.
 * tools/pixel/generate_assets.py (POS) must stay in step with these numbers.
 *
 * Employee seats are listed in pairs that sit next to each other along u, so two people
 * sharing one desk always get a wide desk with both of them in front of it.
 */

export interface Pos { du: number; dv: number }
export type DeskKind = 'Basic' | 'Exec' | 'Analyst'

export interface OfficeLayout {
  founder: Pos
  founderDesk: DeskKind
  seats: Pos[]
  goksel?: Pos // the top floor's special character sits at a desk of his own
}

export const LAYOUT: Record<1 | 2 | 3 | 4, OfficeLayout> = {
  1: { founder: { du: 0, dv: 0 }, founderDesk: 'Basic', seats: [] },
  2: { founder: { du: 0, dv: 0 }, founderDesk: 'Basic', seats: [{ du: 1.7, dv: 0 }, { du: 3.4, dv: 0 }] },
  3: {
    founder: { du: 4.6, dv: 0 },
    founderDesk: 'Exec',
    seats: [{ du: 0, dv: 0 }, { du: 1.7, dv: 0 }, { du: 3.0, dv: 3.0 }, { du: 4.7, dv: 3.0 }],
  },
  4: {
    founder: { du: 7.0, dv: 3.0 },
    founderDesk: 'Exec',
    goksel: { du: 0, dv: 3.0 },
    seats: [{ du: 0, dv: 0 }, { du: 1.7, dv: 0 }, { du: 3.4, dv: 0 }, { du: 5.1, dv: 0 }, { du: 3.0, dv: 3.0 }, { du: 4.7, dv: 3.0 }],
  },
}

export function pixelOffset(pos: Pos): { x: number; y: number } {
  return { x: Math.round(20 * (pos.du - pos.dv)), y: Math.round(10 * (pos.du + pos.dv)) }
}

/** Painter's order: positions further back (smaller u + v) are drawn first. */
export function depthOf(pos: Pos): number {
  return pos.du + pos.dv
}

/**
 * The intern has no desk: he stands in the aisle between the desk rows and now and then walks along it to help.
 * Tiles are measured on the floor; the sprite is drawn at the door spot (0.6, V - 0.55), so paths are offsets from there.
 */
export const DOOR_SPOT: Record<3 | 4, Pos> = { 3: { du: 0.6, dv: 6.45 }, 4: { du: 0.6, dv: 6.65 } }
export const INTERN_PATH: Record<3 | 4, { base: Pos; far: Pos }> = {
  3: { base: { du: 2.5, dv: 3.9 }, far: { du: 6.5, dv: 3.9 } },
  4: { base: { du: 2.0, dv: 3.9 }, far: { du: 8.0, dv: 3.9 } },
}

/** Pixel offset of a floor tile from the door spot. */
export function offsetFromDoor(level: 3 | 4, to: Pos): { x: number; y: number } {
  const from = DOOR_SPOT[level]
  const du = to.du - from.du
  const dv = to.dv - from.dv
  return { x: Math.round(20 * (du - dv)), y: Math.round(10 * (du + dv)) }
}
