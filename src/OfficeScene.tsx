import './OfficeScene.css'

import { TintedLayer, type Tint } from './recolor'
import { DEFAULT_LOOK, employeeLook, type Look } from './look'
import { deskPieces } from './portfolio'

export type FounderLook = Look

type OfficeSceneProps = {
  progress: number
  completed: boolean
  month?: number
  look?: FounderLook
  companyName?: string
  level?: 1 | 2 | 3
  employees?: string[] // names of the people on the team (levels 2 and 3)
  desks?: number // employee desks bought
  decor?: string[] // bought decorations (levels 2 and 3)
  tekin?: boolean // Tekin Abi has been hired
  moods?: Record<string, 'low' | 'high'> // employee name -> mood bubble over their head
  caption?: boolean
}

const assets = `${import.meta.env.BASE_URL}assets/`
const img = (name: string, className = '') => (
  <img className={`office-scene__layer ${className}`.trim()} src={`${assets}PT_PIX_${name}_v001.png`} alt="" draggable={false} />
)

/** Head sprite origin on each level's canvas (where the glasses are drawn). */
const HEAD_ORIGIN: Record<1 | 2 | 3, { x: number; y: number }> = { 1: { x: 117, y: 59 }, 2: { x: 119, y: 45 }, 3: { x: 119, y: 45 } }
const CANVAS: Record<1 | 2 | 3, { w: number; h: number }> = { 1: { w: 240, h: 160 }, 2: { w: 290, h: 188 }, 3: { w: 350, h: 222 } }
const layerSrc = (name: string) => `${assets}PT_PIX_${name}_v001.png`

type Person = { p: string; level: 1 | 2 | 3; look: FounderLook; papers: number; mood?: 'low' | 'high' }

/** The seated person (breathing, blinking) — drawn between the chair and the desk. */
function Seated({ p, level, look, mood }: Person) {
  const skin = look.skin
  const head: Tint = { skin, hair: { style: look.style, index: look.hair }, ...(look.glasses ? { glasses: HEAD_ORIGIN[level] } : {}) }
  return (
    <div className="office-scene__layer office-scene__breath">
      <TintedLayer src={layerSrc(`${p}Torso_${look.style}`)} tint={{ outfit: look.outfit }} />
      <TintedLayer src={layerSrc(`${p}Head_${look.style}1`)} tint={head} />
      <TintedLayer src={layerSrc(`${p}Blink_1`)} tint={{ skin }} className="office-scene__blink" />
      {mood && <span className={`mood-bubble mood-${mood}`} style={{ left: `${((HEAD_ORIGIN[level].x + 8) / CANVAS[level].w) * 100}%`, top: `${((HEAD_ORIGIN[level].y - 9) / CANVAS[level].h) * 100}%` }} role="img" aria-label={mood === 'low' ? 'Morali düşük' : 'Morali yüksek'}>{mood === 'low' ? '😟' : '😊'}</span>}
    </div>
  )
}

/** Typing hands and the paper stack — drawn over the desk. */
function AtDesk({ p, look, papers }: Person) {
  const tint: Tint = { skin: look.skin, outfit: look.outfit }
  return (
    <div className="office-scene__layer">
      <TintedLayer src={layerSrc(`${p}Hands_1a`)} tint={tint} className="office-scene__hands-a" />
      <TintedLayer src={layerSrc(`${p}Hands_1b`)} tint={tint} className="office-scene__hands-b" />
      {img(`${p}PaperStack_${papers}`)}
    </div>
  )
}

/** A layer moved to work slot `k` (34 px, 17 px per slot along the desk row). */
function Slot({ k, children }: { k: number; children: React.ReactNode }) {
  return <div className="office-scene__layer office-scene__slot" style={{ '--k': k } as React.CSSProperties}>{children}</div>
}

export default function OfficeScene({
  progress,
  completed,
  month,
  look = DEFAULT_LOOK,
  companyName,
  level = 1,
  employees = [],
  desks = 0,
  decor = [],
  tekin = false,
  moods = {},
  caption = true,
}: OfficeSceneProps) {
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.min(5, Math.ceil(workProgress * 5)))
  const p = level === 3 ? 'S3_' : level === 2 ? 'S2_' : ''
  const employeePapers = Math.max(1, Math.min(5, paperCount - 1))

  // Slot 0 is the founder. Shared desks come first, then single desks, then bought desks nobody uses yet.
  const people: { slot: number; person: Person }[] = [{ slot: 0, person: { p, level, look, papers: paperCount } }]
  const deskRows: { slot: number; span: 1 | 2 }[] = [{ slot: 0, span: 1 }]
  if (level >= 2) {
    let slot = 1
    for (const piece of deskPieces(employees.length, desks)) {
      deskRows.push({ slot, span: piece.span })
      for (const index of piece.people) {
        const name = employees[index]
        people.push({ slot: slot + (index - piece.people[0]), person: { p, level, look: employeeLook(name), papers: employeePapers, mood: moods[name] } })
      }
      slot += piece.span
    }
  }

  return (
    <section
      className="office-scene"
      aria-label={`${companyName ?? 'Maaş hazırlık ofisi'}${month ? `, ${month}. ay` : ''}`}
    >
      <div className={`office-scene__stage${completed ? ' is-done' : ''}`}>
        <div className={`office-scene__canvas level-${level}`}>
          {level === 3 ? img('S3_Room') : level === 2 ? img('S2_Room') : img('Room_S1')}
          {img(`${p}Cabinet_Plant`)}
          {level >= 2 && decor.map((id) => img(`${p}Decor_${id}`))}
          {people.map(({ slot }) => <Slot key={`c${slot}`} k={slot}>{img(`${p}Chair`)}</Slot>)}
          {people.map(({ slot, person }) => <Slot key={`s${slot}`} k={slot}><Seated {...person} /></Slot>)}
          {deskRows.map(({ slot, span }) => <Slot key={`d${slot}`} k={slot}>{img(`${p}${span === 2 ? 'Desk_Wide' : 'Desk_Basic'}`)}</Slot>)}
          {people.map(({ slot, person }) => <Slot key={`a${slot}`} k={slot}><AtDesk {...person} /></Slot>)}
          {level >= 2 && tekin && (
            <div className="office-scene__layer office-scene__tekin" title="Tekin Abi">
              {img(`${p}Tekin_a`, 'office-scene__tekin-a')}
              {img(`${p}Tekin_b`, 'office-scene__tekin-b')}
            </div>
          )}
        </div>
        {companyName && <span className="office-scene__plate">{companyName}</span>}
        {completed && <span className="office-scene__stamp">TAMAMLANDI</span>}
      </div>
      {caption && <p className="office-scene__caption">{completed ? 'Maaşlar hazır' : 'Maaş evrakları hazırlanıyor'}</p>}
    </section>
  )
}
