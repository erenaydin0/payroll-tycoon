import './OfficeScene.css'

export type FounderLook = { style: 'm' | 'f'; skin: 1 | 2 | 3 }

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
}

const assets = `${import.meta.env.BASE_URL}assets/`
const img = (name: string, className = '') => (
  <img className={`office-scene__layer ${className}`.trim()} src={`${assets}PT_PIX_${name}_v001.png`} alt="" draggable={false} />
)

const FEMALE_FIRST_NAMES = new Set(['Ayşe', 'Elif', 'Zeynep', 'Selin', 'Ece', 'Gizem', 'Naz', 'Pınar'])

/** A stable look for an employee, derived from the name (the first name picks the style). */
export function employeeLookFor(name: string): FounderLook {
  let hash = 0
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  const first = name.split(' ')[0]
  const style = FEMALE_FIRST_NAMES.has(first) ? 'f' : 'm'
  return { style, skin: ((hash % 3) + 1) as 1 | 2 | 3 }
}

type Person = { p: string; look: FounderLook; shift?: 'a' | 'b'; papers: number }

/** The seated person (breathing, blinking) — drawn between the chair and the desk. */
function Seated({ p, look, shift }: Person) {
  return (
    <div className={`office-scene__layer office-scene__breath${shift ? ` office-scene__shift-${shift}` : ''}`}>
      {img(`${p}Torso_${look.style}`)}
      {img(`${p}Head_${look.style}${look.skin}`)}
      {img(`${p}Blink_${look.skin}`, 'office-scene__blink')}
    </div>
  )
}

/** Typing hands and the paper stack — drawn over the desk. */
function AtDesk({ p, look, shift, papers }: Person) {
  return (
    <div className={`office-scene__layer${shift ? ` office-scene__shift-${shift}` : ''}`}>
      {img(`${p}Hands_${look.skin}a`, 'office-scene__hands-a')}
      {img(`${p}Hands_${look.skin}b`, 'office-scene__hands-b')}
      {img(`${p}PaperStack_${papers}`)}
    </div>
  )
}

/** One desk with up to two people; two people alternate (hot-desk). */
function Workstation({ p, looks, papers }: { p: string; looks: FounderLook[]; papers: number }) {
  const people: Person[] = looks.map((look, i) => ({ p, look, papers, shift: looks.length > 1 ? (i === 0 ? 'a' : 'b') : undefined }))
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
  look = { style: 'm', skin: 1 },
  companyName,
  level = 1,
  employees = [],
  decor = [],
  tekin = false,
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
          <Workstation p={p} looks={[look]} papers={paperCount} />
          {deskPeople.map((people, d) => (
            <div key={d} className={`office-scene__layer office-scene__desk-${d + 2}`}>
              <Workstation p={p} looks={people.map(employeeLookFor)} papers={Math.max(1, Math.min(5, paperCount - 1))} />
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
      <p className="office-scene__caption">{completed ? 'Maaşlar hazır' : 'Maaş evrakları hazırlanıyor'}</p>
    </section>
  )
}
