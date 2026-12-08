import { countText } from './format'
import './OfficeScene.css'
import './monthClose.css'
import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { DEFAULT_LOOK, employeeLook, lookFor, type Look } from './look'
import type { OfficeLevel } from './portfolio'
import { LAYOUT, depthOf, type InternLevel } from './layout'
import { CANVAS, sceneFit, type ArtLevel } from './sceneFit'
import { CAST, type FloorCast } from './cast'
import { placeTags } from './sceneTags'

import { tagVars } from './NameTag'
import { useElementSize } from './useElementSize'
import { useDevicePixelRatio } from './useDevicePixelRatio'
import { At, FLOOR_PREFIX, HEAD_ORIGIN, img, px } from './scene/art'
import { ArtResContext } from './art/ArtLayer'
import { noteSceneBox } from './preloadOffice'
import { FloorFigure, Intern } from './scene/Figures'
import { AtDesk, CastAtDesk, CastSeated, DeskCoffee, PersonGear, Seated, Tags } from './scene/People'
import { DEFAULT_GEAR, type FounderLook, type Group, type SceneGear } from './scene/types'

/** Tekir's cat (a Kaşe unlock, E3) is drawn by its own small chunk; it appears when that arrives. */
const SceneCat = lazy(() => import('./scene/Cat'))

export type { FounderLook, ScenePieceId, SceneGear } from './scene/types'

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
  onPetCat?: () => void // Tekir's cat (E3) roams near the door; a tap pets it
  deliveryCue?: { label: string; atRisk: boolean; onActivate: () => void }
  caption?: boolean
  maxHeight?: number // the tallest the stage may be, in CSS pixels (the width is measured)
}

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
  onPetCat,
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
  // the next floor is preloaded in the art set it will be drawn with in this same box
  useEffect(() => noteSceneBox(size?.width, maxHeight, dpr), [size?.width, maxHeight, dpr])
  const { scale } = fit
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
        <ArtResContext.Provider value={fit.res}>
        <div className={`office-scene__canvas level-${level}`} data-art-res={fit.res} style={{ left: -fit.x * fit.deviceScale, top: -fit.y * fit.deviceScale, width: CANVAS[level].w * fit.deviceScale, height: CANVAS[level].h * fit.deviceScale }}>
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
          {!teamView && onPetCat && level >= 2 && <Suspense fallback={null}><SceneCat level={level} onPet={onPetCat} /></Suspense>}
          {!teamView && intern && level >= 3 && <Intern level={level as InternLevel} p={p} fit={fit} onActivate={onPersonActivate} />}
        </div>
        </ArtResContext.Provider>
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
