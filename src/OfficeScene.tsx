import './OfficeScene.css'

type OfficeSceneProps = {
  progress: number
  completed: boolean
  month?: number
}

const assets = `${import.meta.env.BASE_URL}assets/`

export default function OfficeScene({ progress, completed, month }: OfficeSceneProps) {
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.ceil(workProgress * 5))

  return (
    <section
      className="office-scene"
      aria-label={`Maaş hazırlık ofisi${month ? `, ${month}. ay` : ''}`}
    >
      <div className="office-scene__stage">
        <img className="office-scene__layer office-scene__room" src={`${assets}PT_ENV_Room_S1_v001.png`} alt="" />
        <img className="office-scene__layer office-scene__cabinet" src={`${assets}PT_FUR_Cabinet_Plant_NE_v001.png`} alt="" />
        <img className="office-scene__layer office-scene__founder" src={`${assets}PT_CHR_Founder_Seated_SE_v001.png`} alt="" />
        <img className="office-scene__layer office-scene__desk" src={`${assets}PT_FUR_Desk_Basic_NE_v001.png`} alt="" />
        <img
          className="office-scene__layer office-scene__papers"
          src={`${assets}PT_PRP_PaperStack_v001.png`}
          alt=""
          style={{ '--paper-progress': paperCount } as React.CSSProperties}
        />
        {completed && <span className="office-scene__stamp">TAMAMLANDI</span>}
      </div>
      <p className="office-scene__caption">{completed ? 'Maaşlar hazır' : 'Maaş evrakları hazırlanıyor'}</p>
    </section>
  )
}
