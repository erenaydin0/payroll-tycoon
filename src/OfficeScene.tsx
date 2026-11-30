import './OfficeScene.css'

export type FounderLook = { style: 'm' | 'f'; skin: 1 | 2 | 3 }

type OfficeSceneProps = {
  progress: number
  completed: boolean
  month?: number
  look?: FounderLook
  companyName?: string
}

const assets = `${import.meta.env.BASE_URL}assets/`
const img = (name: string, className = '') => (
  <img className={`office-scene__layer ${className}`.trim()} src={`${assets}PT_PIX_${name}_v001.png`} alt="" draggable={false} />
)

export default function OfficeScene({ progress, completed, month, look = { style: 'm', skin: 1 }, companyName }: OfficeSceneProps) {
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.min(5, Math.ceil(workProgress * 5)))

  return (
    <section
      className="office-scene"
      aria-label={`${companyName ?? 'Maaş hazırlık ofisi'}${month ? `, ${month}. ay` : ''}`}
    >
      <div className={`office-scene__stage${completed ? ' is-done' : ''}`}>
        <div className="office-scene__canvas">
          {img('Room_S1')}
          {img('Cabinet_Plant')}
          {img('Chair')}
          <div className="office-scene__layer office-scene__breath">
            {img('Torso_' + look.style)}
            {img(`Head_${look.style}${look.skin}`)}
            {img(`Blink_${look.skin}`, 'office-scene__blink')}
          </div>
          {img('Desk_Basic')}
          {img(`Hands_${look.skin}a`, 'office-scene__hands-a')}
          {img(`Hands_${look.skin}b`, 'office-scene__hands-b')}
          {img(`PaperStack_${paperCount}`)}
        </div>
        {companyName && <span className="office-scene__plate">{companyName}</span>}
        {completed && <span className="office-scene__stamp">TAMAMLANDI</span>}
      </div>
      <p className="office-scene__caption">{completed ? 'Maaşlar hazır' : 'Maaş evrakları hazırlanıyor'}</p>
    </section>
  )
}
