import type { Look } from '../look'
import type { SeatedCast } from '../cast'
import type { Pos } from '../layout'
import type { ArtLevel } from '../sceneFit'

export type FounderLook = Look
export type ScenePieceId = 'keyboard' | 'monitor' | 'headset' | 'chair' | 'standing'
/** One person's visible equipment: the computer plus the active (not worn) pieces. */
export interface SceneGear { computer: 'none' | 'used' | 'new'; pieces: readonly ScenePieceId[] }
/** A person whose gear is unknown still gets a new laptop, so the scene never looks empty while data is missing. */
export const DEFAULT_GEAR: SceneGear = { computer: 'new', pieces: [] }

/** A person at a desk: what the seated layers need to draw them. */
export type Person = { p: string; level: ArtLevel; look: FounderLook; papers: number; id?: string; name?: string; mood?: 'low' | 'high'; tag?: { dx: number; dy: number; moodDx: number }; cast?: SeatedCast }

/** A desk and the people sitting at it, drawn together (one painter's-order slot). */
export type Group = { pos: Pos; desk: string; people: { pos: Pos; person: Person; gear: SceneGear }[] }
