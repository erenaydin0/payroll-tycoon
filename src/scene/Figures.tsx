/** The named characters that stand or walk on the floor, and the yearly intern. */
import type { CSSProperties } from 'react'
import { INTERN_PATH, offsetFromDoor, type InternLevel } from '../layout'
import { DOOR_FEET_Y, WALKER_X, type FloorCast } from '../cast'
import type { ArtLevel, SceneFit } from '../sceneFit'
import { insideWindow, tagWidth } from '../sceneTags'
import { NameTag } from '../NameTag'
import { Frames, px } from './art'

/**
 * A named character standing or walking on the floor (drawn on the whole canvas, tinted by nothing): two frames, a tag
 * under the feet kept inside the visible window, and a tap spot. Walkers also do their round (CSS `--walk-*`).
 */
export function FloorFigure({ member, level, p, fit, onActivate }: { member: FloorCast; level: ArtLevel; p: string; fit: SceneFit; onActivate?: (id: string) => void }) {
  const feet = member.feet[level]
  if (!feet) return null
  const walk = member.walk?.[level]
  const dx = insideWindow(feet.x, tagWidth(member.name), fit, walk?.x ?? 0)
  const vars = walk ? { '--walk-x': px(walk.x), '--walk-y': px(walk.y), '--walk-steps': walk.y } as CSSProperties : undefined
  return (
    <div className={`office-scene__layer office-scene__figure${walk ? ' is-walking' : ''}`} title={member.name} style={vars}>
      <div className="office-scene__layer office-scene__figure-flip" style={{ transformOrigin: `${px(feet.x)} ${px(feet.y)}` }}>
        <Frames name={`${p}${member.sprite}`} />
      </div>
      <NameTag style={{ left: px(feet.x + dx), top: px(feet.y + 12) }}>{member.name}</NameTag>
      {onActivate && <button type="button" className="scene-hotspot" style={{ left: px(feet.x + 6), top: px(feet.y - 22) }} aria-label={`${member.name} ayrıntılarını aç`} onClick={() => onActivate(member.personId)}></button>}
    </div>
  )
}

/** The student intern, who wanders between the desks on floors 3 to 5. */
export function Intern({ level, p, fit, onActivate }: { level: InternLevel; p: string; fit: SceneFit; onActivate?: (id: string) => void }) {
  const path = INTERN_PATH[level]
  const a = offsetFromDoor(level, path.base)
  const b = offsetFromDoor(level, path.far)
  const vars = { '--ax': px(a.x), '--ay': px(a.y), '--bx': px(b.x), '--by': px(b.y), '--walk-steps': Math.max(1, Math.abs(b.y - a.y)) } as CSSProperties
  const feetY = DOOR_FEET_Y[level]
  const tagDx = insideWindow(WALKER_X + a.x, tagWidth('Stajyer'), fit, b.x - a.x)
  return (
    <div className="office-scene__layer office-scene__intern" style={vars} title="Stajyer">
      <div className="office-scene__layer office-scene__intern-flip" style={{ transformOrigin: `${px(WALKER_X)} ${px(feetY)}` }}>
        <Frames name={`${p}Intern`} />
      </div>
      <NameTag style={{ left: px(WALKER_X + tagDx), top: px(feetY + 12) }}>Stajyer</NameTag>
      {onActivate && <button type="button" className="scene-hotspot" style={{ left: px(WALKER_X + 1), top: px(feetY - 17) }} aria-label="Stajyer ayrıntılarını aç" onClick={() => onActivate('intern')}></button>}
    </div>
  )
}
