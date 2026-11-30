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
