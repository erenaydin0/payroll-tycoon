import './OfficeScene.css'

export type FounderLook = { style: 'm' | 'f'; skin: 1 | 2 | 3 }

type OfficeSceneProps = {
  progress: number
  completed: boolean
  month?: number
  look?: FounderLook
  companyName?: string
  level?: 1 | 2
  hasEmployee?: boolean
}

const assets = `${import.meta.env.BASE_URL}assets/`
const img = (name: string, className = '') => (
  <img className={`office-scene__layer ${className}`.trim()} src={`${assets}PT_PIX_${name}_v001.png`} alt="" draggable={false} />
)

/** The employee looks different from the founder: the other style and the next skin tone. */
export function employeeLook(founder: FounderLook): FounderLook {
  return { style: founder.style === 'm' ? 'f' : 'm', skin: ((founder.skin % 3) + 1) as 1 | 2 | 3 }
}

/** Chair, breathing/blinking person, desk, typing hands and the paper stack for one workstation. */
function Workstation({ p, look, occupied, papers }: { p: string; look: FounderLook; occupied: boolean; papers: number }) {
  return (
    <>
      {img(`${p}Chair`)}
      {occupied && (
        <div className="office-scene__layer office-scene__breath">
          {img(`${p}Torso_${look.style}`)}
          {img(`${p}Head_${look.style}${look.skin}`)}
          {img(`${p}Blink_${look.skin}`, 'office-scene__blink')}
        </div>
      )}
      {img(`${p}Desk_Basic`)}
      {occupied && img(`${p}Hands_${look.skin}a`, 'office-scene__hands-a')}
      {occupied && img(`${p}Hands_${look.skin}b`, 'office-scene__hands-b')}
      {occupied && img(`${p}PaperStack_${papers}`)}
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
  hasEmployee = false,
}: OfficeSceneProps) {
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.min(5, Math.ceil(workProgress * 5)))
  const p = level === 2 ? 'S2_' : ''

  return (
    <section
      className="office-scene"
      aria-label={`${companyName ?? 'Maaş hazırlık ofisi'}${month ? `, ${month}. ay` : ''}`}
    >
      <div className={`office-scene__stage${completed ? ' is-done' : ''}`}>
        <div className={`office-scene__canvas level-${level}`}>
          {level === 2 ? img('S2_Room') : img('Room_S1')}
          {img(`${p}Cabinet_Plant`)}
          <Workstation p={p} look={look} occupied papers={paperCount} />
          {level === 2 && (
            <div className="office-scene__layer office-scene__second">
              <Workstation p={p} look={employeeLook(look)} occupied={hasEmployee} papers={Math.max(1, Math.min(5, paperCount - 1))} />
            </div>
          )}
          {level === 2 && (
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
