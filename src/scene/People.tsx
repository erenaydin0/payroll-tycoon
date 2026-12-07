/** The seated people of the office scene and what sits on their desks. */
import { SceneImg, TintedLayer, type Tint } from '../recolor'
import { lookTints } from '../lookTint'
import { depthOf, pixelOffset, type Pos } from '../layout'
import type { SeatedCast } from '../cast'
import type { ArtLevel } from '../sceneFit'
import { firstName } from '../sceneTags'
import { NameTag } from '../NameTag'
import { At, HEAD_ORIGIN, Frames, img, layerSrc, personImg, px } from './art'
import type { Person, SceneGear, ScenePieceId } from './types'

const COFFEE_CUP = { width: 11, height: 13 }
// Place each successive cup along the front edge, clear of hands and monitors.
const CUP_SPOTS: readonly Pos[] = [
  { du: 2.86, dv: 2.67 }, { du: 2.48, dv: 2.62 }, { du: 2.11, dv: 2.69 },
  { du: 1.74, dv: 2.63 }, { du: 1.37, dv: 2.57 },
]

/** The name tag and mood bubble over a seated person's head, kept inside the visible window and clear of other tags. */
export function Tags({ level, name, mood, tag }: Pick<Person, 'level' | 'name' | 'mood' | 'tag'>) {
  const at = (dx: number, dy: number) => ({ left: px(HEAD_ORIGIN[level].x + dx), top: px(HEAD_ORIGIN[level].y + dy) })
  return (
    <>
      {name && <NameTag style={at(8 + (tag?.dx ?? 0), -3 + (tag?.dy ?? 0))}>{firstName(name)}</NameTag>}
      {mood && <span className={`mood-bubble mood-${mood}`} style={at(21 + (tag?.moodDx ?? 0), -8)} role="img" aria-label={mood === 'low' ? 'Morali düşük' : 'Morali yüksek'}>{mood === 'low' ? '😟' : '😊'}</span>}
    </>
  )
}

/** The seated person (breathing, blinking) with a small grey name tag; drawn between the chair and the desk. */
export function Seated(person: Person) {
  const { p, level, look } = person
  const tints = lookTints(look, HEAD_ORIGIN[level])
  return (
    <div className="office-scene__layer office-scene__breath">
      <TintedLayer src={layerSrc(`${p}Torso_${look.style}`)} tint={tints.torso} />
      <TintedLayer src={layerSrc(`${p}Head_${tints.headStyle}1`)} tint={tints.head} />
      <TintedLayer src={layerSrc(`${p}Blink_1`)} tint={tints.blink} className="office-scene__blink" />
      <Tags {...person} />
    </div>
  )
}

/** A named seated character's body: the sprite is drawn at its seat on the canvas already, so it is not moved by `At`. */
export function CastSeated({ p, cast }: Pick<Person, 'p'> & { cast: SeatedCast }) {
  return <div className="office-scene__layer office-scene__breath"><Frames name={`${p}${cast.sprite}`} period="3.6s" /></div>
}

/** Typing hands and the paper stack — drawn over the desk. */
export function AtDesk({ p, look, papers }: Person) {
  const tint: Tint = lookTints(look, { x: 0, y: 0 }).hands
  const body = look.style === 'f' ? 'f' : '' // a woman's sleeves start at her narrower shoulders
  return (
    <div className="office-scene__layer">
      <TintedLayer src={layerSrc(`${p}Hands_${body}1a`)} tint={tint} className="office-scene__hands-a" />
      <TintedLayer src={layerSrc(`${p}Hands_${body}1b`)} tint={tint} className="office-scene__hands-b" />
      {img(`${p}PaperStack_${papers}`)}
    </div>
  )
}

/** A named seated character's hands (pre-placed like the body) and, at the desk, the paper stack. */
export function CastAtDesk({ p, papers, cast, pos }: Pick<Person, 'p' | 'papers'> & { cast: SeatedCast; pos: Pos }) {
  return (
    <>
      <div className="office-scene__layer">
        {personImg(`${p}${cast.sprite}_Hands_a`, 'office-scene__hands-a')}
        {personImg(`${p}${cast.sprite}_Hands_b`, 'office-scene__hands-b')}
      </div>
      <At pos={pos}>{img(`${p}PaperStack_${papers}`)}</At>
    </>
  )
}

/** One person's computer and pieces on the desk, in painter's order (back to front). */
export function PersonGear({ p, exec, gear }: { p: string; exec: boolean; gear: SceneGear }) {
  const x = exec ? 'Exec' : ''
  const has = (id: ScenePieceId) => gear.pieces.includes(id)
  return (
    <div className="office-scene__layer">
      {has('monitor') && img(`${p}Gear_Monitor${x}`)}
      {gear.computer !== 'none' && !exec && img(`${p}Laptop_${gear.computer === 'used' ? 'Used' : 'New'}`)}
      {has('keyboard') && img(`${p}Gear_Keyboard`)}
      {has('standing') && img(`${p}Gear_Standing${x}`)}
      {has('headset') && img(`${p}Gear_Headset${x}`)}
    </div>
  )
}

export function DeskCoffee({ level, count, wide }: { level: ArtLevel; count: number; wide: boolean }) {
  const head = HEAD_ORIGIN[level]
  // The desk plane's isometric origin sits 7 pixels left and 13 above the head sprite origin.
  const deskX = head.x - 7
  const deskY = head.y - 13
  const spots = CUP_SPOTS.slice(0, count)
    .map((spot, index) => ({ ...spot, du: spot.du + (wide && index % 2 === 1 ? 1.7 : 0) }))
    .sort((a, b) => depthOf(a) - depthOf(b))
  return spots.map((spot) => {
    const { x, y } = pixelOffset(spot)
    return <SceneImg key={spot.du} className="office-scene__layer office-coffee-cup" src={layerSrc('OvertimeCup')} style={{
      left: px(deskX + x - 5), top: px(deskY + y - 11),
      width: px(COFFEE_CUP.width), height: px(COFFEE_CUP.height),
    }} />
  })
}
