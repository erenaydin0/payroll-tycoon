import { FOUNDER_ARCHETYPES, FOUNDER_ARCHETYPE_IDS, type FounderArchetype } from './management'
import { useState } from 'react'
import OfficeScene from './OfficeScene'
import CharacterCreator from './CharacterCreator'
import { BackIcon } from './icons'
import { COMPANY_NAME_MAX, FOUNDER_NAME_MAX } from './game'
import type { Look } from './look'

export type SetupDraft = { company: string; founder: string; archetype?: FounderArchetype } & Look

type Props = { draft: SetupDraft; onChange: (draft: SetupDraft) => void; onFinish: () => void }

const STEPS = 3

/** First-run setup as three full-screen steps: welcome, names, character. */
export default function SetupWizard({ draft, onChange, onFinish }: Props) {
  const [step, setStep] = useState(0)
  const next = () => (step === STEPS - 1 ? onFinish() : setStep(step + 1))
  return (
    <div className="wizard" role="dialog" aria-modal="true" aria-label="Kurulum">
      <header className="wizard-head">
        {step > 0 ? <button type="button" className="back-button" onClick={() => setStep(step - 1)} aria-label="Geri"><BackIcon /></button> : <span className="wizard-spacer" />}
        <div className="wizard-dots" aria-label={`Adım ${step + 1} / ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}
        </div>
        <span className="wizard-spacer" />
      </header>

      <div className="wizard-body">
        {step === 0 && (
          <>
            <div className="wizard-art"><OfficeScene progress={0} completed={false} look={draft} level={1} /></div>
            <h1>Payroll Tycoon'a hoş geldin</h1>
            <p>Küçük bir garajda kendi bordro ofisini kuruyorsun. Müşteri bul, bordroları ödeme gününe yetiştir, itibar kazan; sonra ekibini ve ofisini büyüt.</p>
            <ul className="wizard-points">
              <li>Her ay dört hafta: işi dağıt, müşterini mutlu et.</li>
              <li>Para kazandıkça ekip, ekipman ve daha büyük ofisler açılır.</li>
              <li>İlerlemen bu cihazda otomatik kaydedilir.</li>
            </ul>
          </>
        )}
        {step === 1 && (
          <>
            <h1>Şirketini kur</h1>
            <p>Şirkete bir ad ver ve kendini tanıt. Adlar ofis tabelasında ve raporlarda görünür.</p>
            <label className="field"><span>Şirket adı</span><input value={draft.company} maxLength={COMPANY_NAME_MAX} autoComplete="off" placeholder="Örn. Aydın Bordro" onChange={(event) => onChange({ ...draft, company: event.target.value })} /></label>
            <label className="field"><span>Kurucu adı</span><input value={draft.founder} maxLength={FOUNDER_NAME_MAX} autoComplete="off" placeholder="Adın" onChange={(event) => onChange({ ...draft, founder: event.target.value })} /></label>
          </>
        )}
        {step === 2 && (
          <>
            <h1>Karakterini tasarla</h1>
            <p>Ofiste masanın başında sen oturacaksın. Karakterin sahnede, Ekip sayfasında ve Profil'de görünür.</p>
            <CharacterCreator look={draft} onChange={(look) => onChange({ ...draft, ...look })} />
            <label className="field"><span>Kurucu geçmişi</span>
              <select value={draft.archetype ?? ''} onChange={(event) => onChange({ ...draft, archetype: FOUNDER_ARCHETYPE_IDS.find((id) => id === event.target.value) })}>
                <option value="">Standart başlangıç</option>
                {FOUNDER_ARCHETYPE_IDS.map((id) => <option key={id} value={id}>{FOUNDER_ARCHETYPES[id].label}</option>)}
              </select>
            </label>
            {draft.archetype && <small>{FOUNDER_ARCHETYPES[draft.archetype].detail}</small>}
          </>
        )}
      </div>

      <footer className="wizard-foot">
        <button type="button" className="primary-button" onClick={next}>{step === 0 ? 'Başla' : step === 1 ? 'Devam' : 'Ofisi aç'}</button>
      </footer>
    </div>
  )
}
