import { countText } from './format'
import './OfficeScene.css'
import './monthClose.css'
import { Fragment, type CSSProperties } from 'react'

import { SceneImg, TintedLayer, type Tint } from './recolor'
import { lookTints } from './lookTint'
import { DEFAULT_LOOK, GOKSEL_LOOK, employeeLook, lookFor, type Look } from './look'
import type { OfficeLevel } from './portfolio'
import { INTERN_PATH, LAYOUT, depthOf, offsetFromDoor, pixelOffset, type Pos } from './layout'
import { CANVAS, sceneFit, type ArtLevel } from './sceneFit'
import { useElementSize } from './useElementSize'

export type FounderLook = Look
export type ScenePieceId = 'keyboard' | 'monitor' | 'headset' | 'chair' | 'standing'
/** One person's visible equipment: the computer plus the active (not worn) pieces. */
export interface SceneGear { computer: 'none' | 'used' | 'new'; pieces: readonly ScenePieceId[] }
/** A person whose gear is unknown still gets a new laptop, so the scene never looks empty while data is missing. */
const DEFAULT_GEAR: SceneGear = { computer: 'new', pieces: [] }

type OfficeSceneProps = {
  progress: number
  completed: boolean
  month?: number
  look?: FounderLook
  companyName?: string
  founderName?: string
  level?: OfficeLevel
  view?: 'payroll' | 'dev' | 'branch' // level 5 has more offices: the software floor and the branch
  branchStaff?: { id: string; name: string }[] // the branch manager and staff
  devs?: { id: string; name: string }[] // programmers sitting in the software office
  goksel?: boolean
  intern?: boolean // the yearly student intern wanders between the desks (levels 3 and 4)
  employees?: string[] // names of the people on the team (levels 2 and 3)
  employeeIds?: string[] // stable save IDs aligned with employees
  employeeLooks?: (Look | undefined)[] // looks picked in the creator, aligned with employees (absent: the look from the name)
  founderGear?: SceneGear // the founder's own equipment (drawn from the second floor up)
  employeeGear?: (SceneGear | undefined)[] // aligned with employees
  decor?: string[] // bought decorations (levels 2 and 3)
  coffeeCups?: number
  happyHour?: boolean
  sales?: boolean // the sales corner perk: a stand with a banner (modern office and up)
  tekin?: boolean // Tekir Abi has been hired
  moods?: Record<string, 'low' | 'high'> // employee name -> mood bubble over their head
  pings?: { id: string; kind: 'ok' | 'late'; x: number; y: number }[] // week-result bubbles, x/y in % of the visible scene
  onPersonActivate?: (id: string) => void
  deliveryCue?: { label: string; atRisk: boolean; onActivate: () => void }
  caption?: boolean
  maxHeight?: number // the tallest the stage may be, in CSS pixels (the width is measured)
}

const assets = `${import.meta.env.BASE_URL}assets/`
/** A room, furniture or decor layer: recoloured by the palette theme. */
const img = (name: string, className = '') => (
  <SceneImg className={`office-scene__layer ${className}`.trim()} src={`${assets}PT_PIX_${name}_v001.png`} />
)
/** A walking person's frame: people keep their own colours in every theme. */
const personImg = (name: string, className = '') => (
  <img className={`office-scene__layer ${className}`.trim()} src={`${assets}PT_PIX_${name}_v001.png`} alt="" draggable={false} />
)

/**
 * Every in-scene position is a whole number of canvas pixels; the stage sets `--s` (screen pixels per canvas
 * pixel, a whole number) and CSS multiplies, so nothing lands between screen pixels.
 */
const px = (canvasPixels: number) => `calc(var(--s) * ${Math.round(canvasPixels)}px)`

/** Head sprite origin on each level's canvas (where the glasses are drawn). */
const HEAD_ORIGIN: Record<ArtLevel, { x: number; y: number }> = { 1: { x: 117, y: 59 }, 2: { x: 119, y: 45 }, 3: { x: 159, y: 45 }, 4: { x: 163, y: 45 } }
/** Where Tekir Abi's feet touch the floor (y), per level. */
const TEKIN_FEET: Record<ArtLevel, number> = { 1: 0, 2: 98, 3: 118, 4: 120 }
/** Tekir Abi's tea round from the door along the desks, in canvas pixels (2:1 isometric, so one step is 2 px across, 1 down). */
const TEKIN_WALK: Record<ArtLevel, { x: number; y: number }> = { 1: { x: 0, y: 0 }, 2: { x: 128, y: 64 }, 3: { x: 160, y: 80 }, 4: { x: 180, y: 90 } }
/** Walkers turn around their feet: x of the door spot on every level. */
const WALKER_X = 35
/** How far (in tiles) two people squeezed at one small desk sit from its centre. */
const layerSrc = (name: string) => `${assets}PT_PIX_${name}_v001.png`
const COFFEE_CUP = { width: 11, height: 13 }
// Place each successive cup along the front edge, clear of hands and monitors.
const CUP_SPOTS: readonly Pos[] = [
  { du: 2.86, dv: 2.67 }, { du: 2.48, dv: 2.62 }, { du: 2.11, dv: 2.69 },
  { du: 1.74, dv: 2.63 }, { du: 1.37, dv: 2.57 },
]

type Person = { p: string; level: ArtLevel; look: FounderLook; papers: number; id?: string; name?: string; mood?: 'low' | 'high'; labelDy?: number }

const firstName = (name?: string) => (name ?? '').trim().split(/\s+/)[0]

/** The seated person (breathing, blinking) with a small grey name tag; drawn between the chair and the desk. */
function Seated({ p, level, look, name, mood, labelDy = 0 }: Person) {
  const origin = HEAD_ORIGIN[level]
  const tints = lookTints(look, origin)
  const at = (dx: number, dy: number) => ({ left: px(HEAD_ORIGIN[level].x + dx), top: px(HEAD_ORIGIN[level].y + dy) })
  return (
    <div className="office-scene__layer office-scene__breath">
      <TintedLayer src={layerSrc(`${p}Torso_${look.style}`)} tint={tints.torso} />
      <TintedLayer src={layerSrc(`${p}Head_${tints.headStyle}1`)} tint={tints.head} />
      <TintedLayer src={layerSrc(`${p}Blink_1`)} tint={tints.blink} className="office-scene__blink" />
      {name && <span className="name-tag" style={at(8, -3 + labelDy)}>{firstName(name)}</span>}
      {mood && <span className={`mood-bubble mood-${mood}`} style={at(21, -8)} role="img" aria-label={mood === 'low' ? 'Morali düşük' : 'Morali yüksek'}>{mood === 'low' ? '😟' : '😊'}</span>}
    </div>
  )
}

/** Typing hands and the paper stack — drawn over the desk. */
function AtDesk({ p, look, papers }: Person) {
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

/** One person's computer and pieces on the desk, in painter's order (back to front). */
function PersonGear({ p, exec, gear }: { p: string; exec: boolean; gear: SceneGear }) {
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

/** A layer moved to a work position (tile offsets turned into whole canvas pixels). */
function At({ pos, children }: { pos: Pos; children: React.ReactNode }) {
  const { x, y } = pixelOffset(pos)
  return <div className="office-scene__layer" style={{ transform: `translate(${px(x)}, ${px(y)})` }}>{children}</div>
}

function DeskCoffee({ level, count, wide }: { level: ArtLevel; count: number; wide: boolean }) {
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

/**
 * Name-tag collision avoidance: tags are boxed in canvas pixels (width from the name length), and any tag
 * overlapping one already placed is lifted above it. Deterministic: people are processed top-to-bottom, left-to-right.
 */
function labelOffsets(level: ArtLevel, scale: number, items: { id: string; pos: Pos; name: string }[]): Record<string, number> {
  const k = 1 / scale // canvas pixels per screen pixel
  const H = 12 * k
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = []
  const out: Record<string, number> = {}
  const boxes = items.map((item) => {
    const { x, y } = pixelOffset(item.pos)
    const w = (firstName(item.name).length * 6 + 6) * k
    const cx = HEAD_ORIGIN[level].x + 8 + x
    return { id: item.id, cx, y: HEAD_ORIGIN[level].y - 3 + y, w }
  }).sort((a, b) => a.y - b.y || a.cx - b.cx)
  for (const b of boxes) {
    let dy = 0
    for (let guard = 0; guard < 8; guard += 1) {
      const box = { x0: b.cx - b.w / 2, x1: b.cx + b.w / 2, y0: b.y + dy - H, y1: b.y + dy }
      const hit = placed.find((o) => box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0)
      if (!hit) { placed.push(box); break }
      dy = hit.y0 - b.y - 1 // lift just above the label in the way
    }
    out[b.id] = dy
  }
  return out
}

type Group = { pos: Pos; desk: string; people: { pos: Pos; person: Person; gear: SceneGear }[] }

export default function OfficeScene({
  progress,
  completed,
  month,
  look = DEFAULT_LOOK,
  companyName,
  founderName,
  goksel = false,
  intern = false,
  level: officeLevel = 1,
  view = 'payroll',
  devs = [],
  branchStaff = [],
  employees = [],
  employeeIds = [],
  employeeLooks = [],
  founderGear,
  employeeGear = [],
  decor = [],
  sales = false,
  coffeeCups = 0,
  happyHour = false,
  tekin = false,
  moods = {},
  pings = [],
  onPersonActivate,
  deliveryCue,
  caption = true,
  maxHeight,
}: OfficeSceneProps) {
  // The headquarters (level 5) is drawn like the top floor; only its side offices have art of their own.
  const level = Math.min(officeLevel, 4) as ArtLevel
  const [box, size] = useElementSize<HTMLElement>()
  const fit = sceneFit(level, size?.width || CANVAS[level].w, maxHeight)
  const { scale } = fit
  const devView = view === 'dev' && officeLevel >= 5
  const branchView = view === 'branch' && officeLevel >= 5
  const teamView = devView || branchView
  const celebrating = !teamView && level >= 2 && happyHour
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.min(5, Math.ceil(workProgress * 5)))
  const p = devView ? 'S5_' : branchView ? 'S6_' : level === 4 ? 'S4_' : level === 3 ? 'S3_' : level === 2 ? 'S2_' : ''
  const employeePapers = Math.max(1, Math.min(5, paperCount - 1))
  const layout = LAYOUT[level]

  // The founder has a desk of their own; employees take the seats in order.
  const groups: Group[] = teamView ? [] : [{ pos: layout.founder, desk: layout.founderDesk, people: [{ pos: layout.founder, person: { p, level, look, papers: paperCount, id: 'founder', name: founderName }, gear: founderGear ?? DEFAULT_GEAR }] }]
  if (teamView) {
    (devView ? devs : branchStaff).slice(0, layout.seats.length).forEach((dev, i) => {
      groups.push({ pos: layout.seats[i], desk: 'Basic', people: [{ pos: layout.seats[i], person: { p, level, look: employeeLook(dev.name), papers: employeePapers, id: dev.id, name: dev.name }, gear: DEFAULT_GEAR }] })
    })
  } else if (level >= 2) {
    employees.slice(0, layout.seats.length).forEach((name, index) => {
      const pos = layout.seats[index]
      groups.push({ pos, desk: 'Basic', people: [{ pos, person: { p, level, look: lookFor({ name, look: employeeLooks[index] }), papers: employeePapers, id: employeeIds[index], name, mood: moods[name] }, gear: employeeGear[index] ?? DEFAULT_GEAR }] })
    })
  }
  const gokselPos = LAYOUT[level].goksel
  if (!teamView && goksel && gokselPos) {
    groups.push({ pos: gokselPos, desk: 'Analyst', people: [{ pos: gokselPos, person: { p, level, look: GOKSEL_LOOK, papers: employeePapers, id: 'goksel', name: 'Köksal Bey' }, gear: DEFAULT_GEAR }] })
  }
  // Equipment art starts on the second floor (the garage desk has its own old screen); Köksal Bey's analyst desk brings its own screens.
  const showGear = (group: Group) => level >= 2 && group.desk !== 'Analyst'
  groups.sort((a, b) => depthOf(a.pos) - depthOf(b.pos))
  const labelDy = labelOffsets(level, scale, groups.flatMap((g) => g.people.filter(({ person }) => person.id && person.name).map(({ pos, person }) => ({ id: person.id!, pos, name: person.name! }))))

  return (
    <section
      ref={box}
      className="office-scene"
      aria-label={`${companyName ?? 'Maaş hazırlık ofisi'}${month ? `, ${month}. ay` : ''}${celebrating ? ', Happy Hour kutlaması' : ''}`}
    >
      <div className={`office-scene__stage${completed ? ' is-done' : ''}`} style={{ '--s': scale, width: fit.w * scale, height: fit.h * scale } as CSSProperties}>
        <div className={`office-scene__canvas level-${level}`} style={{ left: -fit.x * scale, top: -fit.y * scale, width: CANVAS[level].w * scale, height: CANVAS[level].h * scale }}>
          {devView ? img('S5_Room') : branchView ? img('S6_Room') : level === 4 ? img('S4_Room') : level === 3 ? img('S3_Room') : level === 2 ? img('S2_Room') : img('Room_S1')}
          {img(`${p}Cabinet_Plant`)}
          {!teamView && level >= 2 && decor.map((id) => <Fragment key={id}>{img(`${p}Decor_${id}`)}</Fragment>)}
          {!teamView && sales && level >= 3 && img(`${p}Decor_sales`)}
          {celebrating && img(`${p}Decor_HappyHour`)}
          {groups.map((group, g) => (
            <div key={g} className="office-scene__layer">
              {group.people.map(({ pos, gear }, i) => <At key={`c${i}`} pos={pos}>{img(`${p}Chair${showGear(group) && !teamView && gear.pieces.includes('chair') ? '_Ergo' : ''}`)}</At>)}
              {group.people.map(({ pos, person }, i) => <At key={`s${i}`} pos={pos}><Seated {...person} labelDy={person.id ? labelDy[person.id] : 0} /></At>)}
              <At pos={group.pos}>{img(`${p}Desk_${group.desk}`)}</At>
              {showGear(group) && group.people.map(({ pos, gear }, i) => (
                <At key={`g${i}`} pos={pos}>
                  <PersonGear p={p} exec={group.desk === 'Exec'} gear={teamView ? DEFAULT_GEAR : gear} />
                </At>
              ))}
              {group.people.map(({ pos, person }, i) => <At key={`a${i}`} pos={pos}><AtDesk {...person} /></At>)}
              {!teamView && coffeeCups > 0 && group.people.length > 0 && (
                <At pos={group.pos}>
                  <DeskCoffee level={level} count={coffeeCups} wide={group.desk === 'Wide'} />
                </At>
              )}
            </div>
          ))}
          {onPersonActivate && groups.flatMap((group) => group.people.map(({ pos, person }) => {
            if (!person.id) return null
            const index = employeeIds.indexOf(person.id)
            const separation = index < 0 ? 0 : index % 2 === 0 ? -7 : 7
            return <At key={`hotspot-${person.id}`} pos={pos}>
              <button
                type="button"
                className="scene-hotspot"
                style={{ left: px(HEAD_ORIGIN[level].x + 32 + separation), top: px(HEAD_ORIGIN[level].y + 38) }}
                aria-label={`${person.name ?? 'Kurucu'} ayrıntılarını aç`}
                onClick={() => onPersonActivate(person.id!)}
              ></button>
            </At>
          }))}
          {!teamView && level >= 2 && tekin && (
            <div className="office-scene__layer office-scene__tekin" title="Tekir Abi" style={{ '--walk-x': px(TEKIN_WALK[level].x), '--walk-y': px(TEKIN_WALK[level].y), '--walk-steps': TEKIN_WALK[level].y } as CSSProperties}>
              <div className="office-scene__layer office-scene__tekin-flip" style={{ transformOrigin: `${px(WALKER_X)} ${px(TEKIN_FEET[level])}` }}>
                {personImg(`${p}Tekin_a`, 'office-scene__tekin-a')}
                {personImg(`${p}Tekin_b`, 'office-scene__tekin-b')}
              </div>
              <span className="name-tag" style={{ left: px(WALKER_X), top: px(TEKIN_FEET[level] + 12) }}>Tekir Abi</span>
              {onPersonActivate && <button type="button" className="scene-hotspot" style={{ left: px(WALKER_X + 6), top: px(TEKIN_FEET[level] - 22) }} aria-label="Tekir Abi ve çay planı ayrıntılarını aç" onClick={() => onPersonActivate('tekin')}></button>}
            </div>
          )}
          {!teamView && intern && (level === 3 || level === 4) && (() => {
            const path = INTERN_PATH[level]
            const a = offsetFromDoor(level, path.base)
            const b = offsetFromDoor(level, path.far)
            const vars = { '--ax': px(a.x), '--ay': px(a.y), '--bx': px(b.x), '--by': px(b.y), '--walk-steps': Math.max(1, Math.abs(b.y - a.y)) } as CSSProperties
            return (
              <div className="office-scene__layer office-scene__intern" style={vars} title="Stajyer">
                <div className="office-scene__layer office-scene__intern-flip" style={{ transformOrigin: `${px(WALKER_X)} ${px(TEKIN_FEET[level])}` }}>
                  {personImg(`${p}Intern_a`, 'office-scene__tekin-a')}
                  {personImg(`${p}Intern_b`, 'office-scene__tekin-b')}
                </div>
                <span className="name-tag" style={{ left: px(WALKER_X), top: px(TEKIN_FEET[level] + 12) }}>Stajyer</span>
                {onPersonActivate && <button type="button" className="scene-hotspot" style={{ left: px(WALKER_X + 1), top: px(TEKIN_FEET[level] - 17) }} aria-label="Stajyer ayrıntılarını aç" onClick={() => onPersonActivate('intern')}></button>}
              </div>
            )
          })()}
        </div>
        {pings.map((p) => <span key={p.id} className={`mood-bubble ping-bubble ping-${p.kind}`} style={{ left: px((p.x / 100) * fit.w), top: px((p.y / 100) * fit.h) }} role="img" aria-label={p.kind === 'ok' ? 'Teslim edildi' : 'Gecikti'}>{p.kind === 'ok' ? '✓' : '!'}</span>)}
        {deliveryCue && <button type="button" className={`office-scene__delivery-marker${deliveryCue.atRisk ? ' is-risk' : ''}`} onClick={deliveryCue.onActivate} aria-label={`Teslim ayrıntısı: ${deliveryCue.label}`}>⚑ {deliveryCue.label}</button>}
        {completed && <span className="office-scene__stamp">TAMAMLANDI</span>}
      </div>
      {!teamView && employees.length > layout.seats.length && <p className="office-scene__caption">+{countText(employees.length - layout.seats.length)} kişi</p>}
      {caption && <p className="office-scene__caption">{completed ? 'Maaşlar hazır' : 'Maaş evrakları hazırlanıyor'}</p>}
    </section>
  )
}
