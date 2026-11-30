import './OfficeScene.css'

import { TintedLayer, type Tint } from './recolor'
import { DEFAULT_LOOK, employeeLook, type Look } from './look'

export type FounderLook = Look

type OfficeSceneProps = {
  progress: number
  completed: boolean
  month?: number
  look?: FounderLook
  companyName?: string
  level?: 1 | 2 | 3
  employees?: string[] // names of the people on the team (level 2)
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
const HEAD_ORIGIN: Record<1 | 2 | 3, { x: number; y: number }> = { 1: { x: 117, y: 59 }, 2: { x: 137, y: 51 }, 3: { x: 127, y: 43 } }
const CANVAS: Record<1 | 2 | 3, { w: number; h: number }> = { 1: { w: 240, h: 160 }, 2: { w: 280, h: 190 }, 3: { w: 320, h: 200 } }
const layerSrc = (name: string) => `${assets}PT_PIX_${name}_v001.png`

type Person = { p: string; level: 1 | 2 | 3; look: FounderLook; shift?: 'a' | 'b'; papers: number; mood?: 'low' | 'high' }

/** The seated person (breathing, blinking) — drawn between the chair and the desk. */
function Seated({ p, level, look, shift, mood }: Person) {
  const skin = look.skin
  const head: Tint = { skin, hair: { style: look.style, index: look.hair }, ...(look.glasses ? { glasses: HEAD_ORIGIN[level] } : {}) }
  return (
    <div className={`office-scene__layer office-scene__breath${shift ? ` office-scene__shift-${shift}` : ''}`}>
      <TintedLayer src={layerSrc(`${p}Torso_${look.style}`)} tint={{ outfit: look.outfit }} />
      <TintedLayer src={layerSrc(`${p}Head_${look.style}1`)} tint={head} />
      <TintedLayer src={layerSrc(`${p}Blink_1`)} tint={{ skin }} className="office-scene__blink" />
      {mood && <span className={`mood-bubble mood-${mood}`} style={{ left: `${((HEAD_ORIGIN[level].x + 8) / CANVAS[level].w) * 100}%`, top: `${((HEAD_ORIGIN[level].y - 9) / CANVAS[level].h) * 100}%` }} role="img" aria-label={mood === 'low' ? 'Morali düşük' : 'Morali yüksek'}>{mood === 'low' ? '😟' : '😊'}</span>}
    </div>
  )
}

/** Typing hands and the paper stack — drawn over the desk. */
function AtDesk({ p, look, shift, papers }: Person) {
  const tint: Tint = { skin: look.skin, outfit: look.outfit }
  return (
    <div className={`office-scene__layer${shift ? ` office-scene__shift-${shift}` : ''}`}>
      <TintedLayer src={layerSrc(`${p}Hands_1a`)} tint={tint} className="office-scene__hands-a" />
      <TintedLayer src={layerSrc(`${p}Hands_1b`)} tint={tint} className="office-scene__hands-b" />
      {img(`${p}PaperStack_${papers}`)}
    </div>
  )
}

/** One desk with up to two people; two people alternate (hot-desk). */
function Workstation({ p, level, looks, papers, moods = [] }: { p: string; level: 1 | 2 | 3; looks: FounderLook[]; papers: number; moods?: ('low' | 'high' | undefined)[] }) {
  const people: Person[] = looks.map((look, i) => ({ p, level, look, papers, mood: moods[i], shift: looks.length > 1 ? (i === 0 ? 'a' : 'b') : undefined }))
  return (
    <>
      {img(`${p}Chair`)}
      {people.map((person, i) => <Seated key={`s${i}`} {...person} />)}
      {img(`${p}Desk_Basic`)}
      {people.map((person, i) => <AtDesk key={`d${i}`} {...person} />)}
    </>
  )
}

export default function OfficeScene({
  progress,
  completed,
  month,
  look = DEFAULT_LOOK,
  companyName,
  level = 1,
  employees = [],
  decor = [],
  tekin = false,
  moods = {},
  caption = true,
}: OfficeSceneProps) {
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.min(5, Math.ceil(workProgress * 5)))
  const p = level === 3 ? 'S3_' : level === 2 ? 'S2_' : ''
  // Employees fill the desks first; once there are more people than desks the rest share.
  const desks = level === 3 ? 2 : level === 2 ? 1 : 0
  const deskPeople = Array.from({ length: desks }, (_, d) => employees.filter((_, i) => i % desks === d))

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
          <Workstation p={p} level={level} looks={[look]} papers={paperCount} />
          {deskPeople.map((people, d) => (
            <div key={d} className={`office-scene__layer office-scene__desk-${d + 2}`}>
              <Workstation p={p} level={level} looks={people.map(employeeLook)} moods={people.map((name) => moods[name])} papers={Math.max(1, Math.min(5, paperCount - 1))} />
            </div>
          ))}
          {level >= 2 && tekin && (
            <div className="office-scene__layer office-scene__tekin" title="Tekin Abi">
              {img('S2_Tekin_a', 'office-scene__tekin-a')}
              {img('S2_Tekin_b', 'office-scene__tekin-b')}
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
