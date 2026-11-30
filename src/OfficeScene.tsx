import './OfficeScene.css'

type OfficeSceneProps = {
  progress: number
  completed: boolean
  month?: number
}

const assets = `${import.meta.env.BASE_URL}assets/`

export default function OfficeScene({ progress, completed, month }: OfficeSceneProps) {
  const workProgress = Math.max(0, Math.min(1, progress))
  const paperCount = Math.max(1, Math.min(5, Math.ceil(workProgress * 5)))

  return (
    <section
      className="office-scene"
      aria-label={`Maaş hazırlık ofisi${month ? `, ${month}. ay` : ''}`}
    >
      <div className="office-scene__stage">
        <img className="office-scene__layer" src={`${assets}PT_PIX_Room_S1_v001.png`} alt="" />
        <img className="office-scene__layer" src={`${assets}PT_PIX_Cabinet_Plant_v001.png`} alt="" />
        <img className="office-scene__layer" src={`${assets}PT_PIX_Founder_Seated_v001.png`} alt="" />
        <img className="office-scene__layer" src={`${assets}PT_PIX_Desk_Basic_v001.png`} alt="" />
        <img className="office-scene__layer" src={`${assets}PT_PIX_PaperStack_${paperCount}_v001.png`} alt="" />
        {completed && <span className="office-scene__stamp">TAMAMLANDI</span>}
      </div>
      <p className="office-scene__caption">{completed ? 'Maaşlar hazır' : 'Maaş evrakları hazırlanıyor'}</p>
    </section>
  )
}
