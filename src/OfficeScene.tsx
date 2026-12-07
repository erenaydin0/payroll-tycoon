import { countText } from './format'
import './OfficeScene.css'
import './monthClose.css'
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { SceneImg, type Tint } from './recolor'
import { ArtResContext, LookLayer, PersonLayer, ThemedLayer, useArtUrl } from './art/ArtLayer'
import { noteSceneBox } from './preloadOffice'
import { lookTints } from './lookTint'
import { DEFAULT_LOOK, employeeLook, lookFor, type Look } from './look'
import type { OfficeLevel } from './portfolio'
import { INTERN_PATH, LAYOUT, depthOf, offsetFromDoor, pixelOffset, type InternLevel, type Pos } from './layout'
import { CANVAS, sceneFit, type ArtLevel, type SceneFit } from './sceneFit'
import { CAST, DOOR_FEET_Y, WALKER_X, type FloorCast, type SeatedCast } from './cast'
import { firstName, insideWindow, placeTags, tagWidth } from './sceneTags'
import { NameTag, tagVars } from './NameTag'
import { useElementSize } from './useElementSize'
import { useDevicePixelRatio } from './useDevicePixelRatio'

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
  view?: 'payroll' | 'dev' | 'branch' // level 5 has more offices: the software floor and the branch (drawn with floor 4's room size)
  branchStaff?: { id: string; name: string }[] // the branch manager and staff
  devs?: { id: string; name: string }[] // programmers sitting in the software office
  cast?: readonly string[] // ids of the named characters the game has (src/cast.ts): they appear on the floors they belong to
  intern?: boolean // the yearly student intern wanders between the desks (floors 3 to 5)
  employees?: string[] // names of the people on the team (levels 2 and 3)
  employeeIds?: string[] // stable save IDs aligned with employees
  employeeLooks?: (Look | undefined)[] // looks picked in the creator, aligned with employees (absent: the look from the name)
  founderGear?: SceneGear // the founder's own equipment (drawn from the second floor up)
  employeeGear?: (SceneGear | undefined)[] // aligned with employees
  decor?: string[] // bought decorations (levels 2 and 3)
  coffeeCups?: number
  happyHour?: boolean
  sales?: boolean // the sales corner perk: a stand with a banner (modern office and up)
  moods?: Record<string, 'low' | 'high'> // employee name -> mood bubble over their head
  pings?: { id: string; kind: 'ok' | 'late'; x: number; y: number }[] // week-result bubbles, x/y in % of the visible scene
  onPersonActivate?: (id: string) => void
  deliveryCue?: { label: string; atRisk: boolean; onActivate: () => void }
  caption?: boolean
  maxHeight?: number // the tallest the stage may be, in CSS pixels (the width is measured)
}

/** A room, furniture or decor layer: recoloured by the palette theme. */
const img = (name: string, className = '') => <ThemedLayer stem={name} className={className} />
/** A person's frame: people keep their own colours in every theme. */
const personImg = (name: string, className = '') => <PersonLayer stem={name} className={className} />
/**
 * The two frames (`_a`, `_b`) of a named character, shown one after the other: each frame is a full-canvas layer, and the
 * flip is one `steps()` jump per frame (no in-between), so the sprite never lands between canvas pixels.
 */
const Frames = ({ name, period }: { name: string; period?: string }) => (
  <span className="office-scene__layer office-scene__frames" style={period ? { '--frame-period': period } as CSSProperties : undefined}>
    {personImg(`${name}_a`, 'office-scene__frame-a')}
    {personImg(`${name}_b`, 'office-scene__frame-b')}
  </span>
)
/** The art that draws each level's main office (the headquarters has its own set; the software and branch views are separate). */
const FLOOR_PREFIX: Record<ArtLevel, string> = { 1: '', 2: 'S2_', 3: 'S3_', 4: 'S4_', 5: 'S7_' }

/**
 * Every in-scene position is a whole number of canvas pixels times `--s`. The art (`.office-scene__art`) is laid out in
 * DEVICE pixels: `--s` there is the whole device scale, so every length is an integer, and the wrapper is shrunk by
 * `scale(1 / dpr)` to fit the CSS layout. Fractional CSS lengths (1.333 px per art pixel) are truncated to 1/64 px by
 * the layout engine and make the raster sample one stored pixel column twice somewhere in the picture; integer device
 * lengths under a pure scale do not. Outside the art (week-result bubbles) `--s` is the CSS scale.
 */
const px = (canvasPixels: number) => `calc(var(--s) * ${Math.round(canvasPixels)}px)`

/** Head sprite origin on each level's canvas (where the glasses are drawn). */
const HEAD_ORIGIN: Record<ArtLevel, { x: number; y: number }> = { 1: { x: 117, y: 59 }, 2: { x: 119, y: 45 }, 3: { x: 159, y: 45 }, 4: { x: 163, y: 45 }, 5: { x: 163, y: 45 } }
const COFFEE_CUP = { width: 11, height: 13 }
// Place each successive cup along the front edge, clear of hands and monitors.
const CUP_SPOTS: readonly Pos[] = [
  { du: 2.86, dv: 2.67 }, { du: 2.48, dv: 2.62 }, { du: 2.11, dv: 2.69 },
  { du: 1.74, dv: 2.63 }, { du: 1.37, dv: 2.57 },
]

type Person = { p: string; level: ArtLevel; look: FounderLook; papers: number; id?: string; name?: string; mood?: 'low' | 'high'; tag?: { dx: number; dy: number; moodDx: number }; cast?: SeatedCast }

/** The name tag and mood bubble over a seated person's head, kept inside the visible window and clear of other tags. */
function Tags({ level, name, mood, tag }: Pick<Person, 'level' | 'name' | 'mood' | 'tag'>) {
  const at = (dx: number, dy: number) => ({ left: px(HEAD_ORIGIN[level].x + dx), top: px(HEAD_ORIGIN[level].y + dy) })
  return (
    <>
      {name && <NameTag style={at(8 + (tag?.dx ?? 0), -3 + (tag?.dy ?? 0))}>{firstName(name)}</NameTag>}
      {mood && <span className={`mood-bubble mood-${mood}`} style={at(21 + (tag?.moodDx ?? 0), -8)} role="img" aria-label={mood === 'low' ? 'Morali düşük' : 'Morali yüksek'}>{mood === 'low' ? '😟' : '😊'}</span>}
    </>
  )
}

/** The seated person (breathing, blinking) with a small grey name tag; drawn between the chair and the desk. */
function Seated(person: Person) {
  const { p, level, look } = person
  const tints = lookTints(look, HEAD_ORIGIN[level])
  return (
    <div className="office-scene__layer office-scene__breath">
      <LookLayer stem={`${p}Torso_${look.style}`} tint={tints.torso} />
      <LookLayer stem={`${p}Head_${tints.headStyle}1`} tint={tints.head} />
      <LookLayer stem={`${p}Blink_1`} tint={tints.blink} className="office-scene__blink" />
      <Tags {...person} />
    </div>
  )
}

/** A named seated character's body: the sprite is drawn at its seat on the canvas already, so it is not moved by `At`. */
function CastSeated({ p, cast }: Pick<Person, 'p'> & { cast: SeatedCast }) {
  return <div className="office-scene__layer office-scene__breath"><Frames name={`${p}${cast.sprite}`} period="3.6s" /></div>
}

/** Typing hands and the paper stack — drawn over the desk. */
function AtDesk({ p, look, papers }: Person) {
  const tint: Tint = lookTints(look, { x: 0, y: 0 }).hands
  const body = look.style === 'f' ? 'f' : '' // a woman's sleeves start at her narrower shoulders
  return (
    <div className="office-scene__layer">
      <LookLayer stem={`${p}Hands_${body}1a`} tint={tint} className="office-scene__hands-a" />
      <LookLayer stem={`${p}Hands_${body}1b`} tint={tint} className="office-scene__hands-b" />
      {img(`${p}PaperStack_${papers}`)}
    </div>
  )
}

/** A named seated character's hands (pre-placed like the body) and, at the desk, the paper stack. */
function CastAtDesk({ p, papers, cast, pos }: Pick<Person, 'p' | 'papers'> & { cast: SeatedCast; pos: Pos }) {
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
  const cup = useArtUrl('OvertimeCup')
  const head = HEAD_ORIGIN[level]
  // The desk plane's isometric origin sits 7 pixels left and 13 above the head sprite origin.
  const deskX = head.x - 7
  const deskY = head.y - 13
  const spots = CUP_SPOTS.slice(0, count)
    .map((spot, index) => ({ ...spot, du: spot.du + (wide && index % 2 === 1 ? 1.7 : 0) }))
    .sort((a, b) => depthOf(a) - depthOf(b))
  return spots.map((spot) => {
    const { x, y } = pixelOffset(spot)
    return <SceneImg key={spot.du} className="office-scene__layer office-coffee-cup" src={cup} style={{
      left: px(deskX + x - 5), top: px(deskY + y - 11),
      width: px(COFFEE_CUP.width), height: px(COFFEE_CUP.height),
    }} />
  })
}

/**
 * A named character standing or walking on the floor (drawn on the whole canvas, tinted by nothing): two frames, a tag
 * under the feet kept inside the visible window, and a tap spot. Walkers also do their round (CSS `--walk-*`).
 */
function FloorFigure({ member, level, p, fit, onActivate }: { member: FloorCast; level: ArtLevel; p: string; fit: SceneFit; onActivate?: (id: string) => void }) {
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

type Group = { pos: Pos; desk: string; people: { pos: Pos; person: Person; gear: SceneGear }[] }

export default function OfficeScene({
  progress,
  completed,
  month,
  look = DEFAULT_LOOK,
  companyName,
  founderName,
  cast = [],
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
  moods = {},
  pings = [],
  onPersonActivate,
  deliveryCue,
  caption = true,
  maxHeight,
}: OfficeSceneProps) {
  const devView = view === 'dev' && officeLevel >= 5
  const branchView = view === 'branch' && officeLevel >= 5
  const teamView = devView || branchView
  // The software and branch offices are drawn on floor 4's canvas; the main office has its own art on every floor.
  const level: ArtLevel = teamView ? 4 : officeLevel
  const [box, size] = useElementSize<HTMLElement>()
  const dpr = useDevicePixelRatio()
  const fit = sceneFit(level, size?.width || CANVAS[level].w, maxHeight, dpr)
  const { scale } = fit
  useEffect(() => noteSceneBox(size?.width, maxHeight, dpr), [size?.width, maxHeight, dpr])
  // Whatever sits above or beside the scene (centring, text heights) may leave the stage between device pixels; a relative
  // nudge of less than one device pixel puts its corner back on the grid (measured after layout, every render).
  const stage = useRef<HTMLDivElement>(null)
  const [nudge, setNudge] = useState({ x: 0, y: 0 })
  useLayoutEffect(() => {
    const rect = stage.current?.getBoundingClientRect()
    if (!rect) return
    // Layout keeps 1/64 CSS px (0.05 device px at DPR 3), which the painter absorbs; a larger gap is a real offset. The two
    // thresholds make the nudge stable: it is added from 0.15 device px and dropped only below 0.05.
    const back = (measured: number, applied: number) => {
      const raw = measured - applied
      const gap = Math.round(raw * dpr) - raw * dpr
      return Math.abs(gap) < (applied === 0 ? 0.15 : 0.05) ? 0 : gap / dpr
    }
    const next = { x: back(rect.left, nudge.x), y: back(rect.top, nudge.y) }
    // a change under 1/50 CSS px is layout rounding (1/64), not a new position: keeping it stops the effect from chasing itself
    if (Math.abs(next.x - nudge.x) > 0.02 || Math.abs(next.y - nudge.y) > 0.02) setNudge(next)
  })
  const celebrating = !teamView && level >= 2 && happyHour
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.min(5, Math.ceil(workProgress * 5)))
  const p = devView ? 'S5_' : branchView ? 'S6_' : FLOOR_PREFIX[level]
  const employeePapers = Math.max(1, Math.min(5, paperCount - 1))
  const layout = LAYOUT[level]
  const here = teamView ? [] : CAST.filter((member) => cast.includes(member.id) && (member.kind === 'seated' ? member.floors.includes(level) : member.feet[level]))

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
  const seatedPos = layout.koksal
  for (const member of here) {
    if (member.kind !== 'seated' || !seatedPos) continue
    groups.push({ pos: seatedPos, desk: member.desk, people: [{ pos: seatedPos, person: { p, level, look: DEFAULT_LOOK, papers: employeePapers, id: member.personId, name: member.name, cast: member }, gear: DEFAULT_GEAR }] })
  }
  // Equipment art starts on the second floor (the garage desk has its own old screen); the analyst desk brings its own screens.
  const showGear = (group: Group) => level >= 2 && group.desk !== 'Analyst'
  groups.sort((a, b) => depthOf(a.pos) - depthOf(b.pos))
  const tags = placeTags(HEAD_ORIGIN[level], fit, groups.flatMap((g) => g.people.filter(({ person }) => person.id && person.name).map(({ pos, person }) => ({ id: person.id!, pos, name: person.name!, mood: Boolean(person.mood) }))))
  const standers = here.filter((member): member is FloorCast => member.kind === 'stander')
  const walkers = here.filter((member): member is FloorCast => member.kind === 'walker')

  return (
    <section
      ref={box}
      className="office-scene"
      aria-label={`${companyName ?? 'Maaş hazırlık ofisi'}${month ? `, ${month}. ay` : ''}${celebrating ? ', Happy Hour kutlaması' : ''}`}
    >
      <div ref={stage} className={`office-scene__stage${completed ? ' is-done' : ''}`} data-device-scale={fit.deviceScale} style={{ '--s': scale, marginLeft: fit.offset, left: nudge.x, top: nudge.y, transition: 'none', width: fit.w * scale, height: fit.h * scale } as CSSProperties}>
        <div className="office-scene__art" style={{ '--s': fit.deviceScale, '--k': dpr, ...tagVars(fit.w * scale, dpr), width: fit.w * fit.deviceScale, height: fit.h * fit.deviceScale, transform: dpr === 1 ? undefined : `scale(${1 / dpr})` } as CSSProperties}>
        <div className={`office-scene__canvas level-${level}`} data-art-res={fit.res} style={{ left: -fit.x * fit.deviceScale, top: -fit.y * fit.deviceScale, width: CANVAS[level].w * fit.deviceScale, height: CANVAS[level].h * fit.deviceScale }}>
        <ArtResContext.Provider value={fit.res}>
          {level === 1 ? img('Room_S1') : img(`${p}Room`)}
          {img(`${p}Cabinet_Plant`)}
          {!teamView && level >= 2 && decor.map((id) => <Fragment key={id}>{img(`${p}Decor_${id}`)}</Fragment>)}
          {!teamView && sales && level >= 3 && img(`${p}Decor_sales`)}
          {celebrating && img(`${p}Decor_HappyHour`)}
          {[
            ...groups.map((group, g) => ({ depth: depthOf(group.pos), node: (
            <div key={`g${g}`} className="office-scene__layer">
              {group.people.map(({ pos, gear }, i) => <At key={`c${i}`} pos={pos}>{img(`${p}Chair${showGear(group) && !teamView && gear.pieces.includes('chair') ? '_Ergo' : ''}`)}</At>)}
              {group.people.map(({ pos, person }, i) => person.cast
                ? <Fragment key={`s${i}`}><CastSeated p={p} cast={person.cast} /><At pos={pos}><Tags {...person} tag={tags[person.id!]} /></At></Fragment>
                : <At key={`s${i}`} pos={pos}><Seated {...person} tag={person.id ? tags[person.id] : undefined} /></At>)}
              <At pos={group.pos}>{img(`${p}Desk_${group.desk}`)}</At>
              {showGear(group) && group.people.map(({ pos, gear }, i) => (
                <At key={`g${i}`} pos={pos}>
                  <PersonGear p={p} exec={group.desk === 'Exec'} gear={teamView ? DEFAULT_GEAR : gear} />
                </At>
              ))}
              {group.people.map(({ pos, person }, i) => person.cast
                ? <CastAtDesk key={`a${i}`} p={p} papers={person.papers} cast={person.cast} pos={pos} />
                : <At key={`a${i}`} pos={pos}><AtDesk {...person} /></At>)}
              {!teamView && coffeeCups > 0 && group.people.length > 0 && (
                <At pos={group.pos}>
                  <DeskCoffee level={level} count={coffeeCups} wide={group.desk === 'Wide'} />
                </At>
              )}
            </div>
            ) })),
            ...standers.map((member) => ({ depth: depthOf(member.tile?.[level] ?? layout.founder), node: <FloorFigure key={member.id} member={member} level={level} p={p} fit={fit} onActivate={onPersonActivate} /> })),
          ].sort((a, b) => a.depth - b.depth).map(({ node }) => node)}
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
          {walkers.map((member) => <FloorFigure key={member.id} member={member} level={level} p={p} fit={fit} onActivate={onPersonActivate} />)}
          {!teamView && intern && level >= 3 && (() => {
            const path = INTERN_PATH[level as InternLevel]
            const a = offsetFromDoor(level as InternLevel, path.base)
            const b = offsetFromDoor(level as InternLevel, path.far)
            const vars = { '--ax': px(a.x), '--ay': px(a.y), '--bx': px(b.x), '--by': px(b.y), '--walk-steps': Math.max(1, Math.abs(b.y - a.y)) } as CSSProperties
            const feetY = DOOR_FEET_Y[level]
            const tagDx = insideWindow(WALKER_X + a.x, tagWidth('Stajyer'), fit, b.x - a.x)
            return (
              <div className="office-scene__layer office-scene__intern" style={vars} title="Stajyer">
                <div className="office-scene__layer office-scene__intern-flip" style={{ transformOrigin: `${px(WALKER_X)} ${px(feetY)}` }}>
                  <Frames name={`${p}Intern`} />
                </div>
                <NameTag style={{ left: px(WALKER_X + tagDx), top: px(feetY + 12) }}>Stajyer</NameTag>
                {onPersonActivate && <button type="button" className="scene-hotspot" style={{ left: px(WALKER_X + 1), top: px(feetY - 17) }} aria-label="Stajyer ayrıntılarını aç" onClick={() => onPersonActivate('intern')}></button>}
              </div>
            )
          })()}
        </ArtResContext.Provider>
        </div>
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
