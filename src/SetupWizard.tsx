import { FOUNDER_ARCHETYPES, type FounderArchetype } from './management'
import { useState } from 'react'
import OfficeScene from './OfficeScene'
import CharacterCreator, { hasLocks } from './CharacterCreator'
import { BackIcon } from './sheetIcons'
import { COMPANY_NAME_MAX, FOUNDER_NAME_MAX } from './game'
import { randomLook, type Look } from './look'

export type SetupDraft = { company: string; founder: string; archetype?: FounderArchetype } & Look

type Props = { draft: SetupDraft; onChange: (draft: SetupDraft) => void; onFinish: (draft?: SetupDraft) => void }

const STEPS = 4

/** Founder backgrounds as cards: a sign, the name and what it changes. */
const BACKGROUNDS: readonly { id?: FounderArchetype; icon: string; label: string; detail: string; flavor: string }[] = [
  { icon: '📋', label: 'Standart başlangıç', detail: 'Ek avantaj yok; her şey senin kararlarına kalmış.', flavor: 'Temiz sayfa.' },
  { id: 'inspector', icon: '🔍', label: FOUNDER_ARCHETYPES.inspector.label, detail: FOUNDER_ARCHETYPES.inspector.detail, flavor: 'Yıllarca başkalarının bordrosunu denetledin.' },
  { id: 'sales', icon: '🎤', label: FOUNDER_ARCHETYPES.sales.label, detail: FOUNDER_ARCHETYPES.sales.detail, flavor: 'Bir kahveyle sözleşme bağlarsın.' },
  { id: 'systems', icon: '⚙️', label: FOUNDER_ARCHETYPES.systems.label, detail: FOUNDER_ARCHETYPES.systems.detail, flavor: 'Excel makroların efsane.' },
]

const QUICK_COMPANIES = ['Ay Bordro', 'Pusula Bordro', 'Çınar Danışmanlık', 'Mavi Kalem Bordro', 'Atlas Bordro'] as const
const QUICK_FOUNDERS = ['Deniz', 'Ece', 'Kaan', 'Ada', 'Mert', 'Nil'] as const
const pickOne = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

/** First-run setup as four full-screen steps: welcome, names, character, background. 'Hızlı başla' skips them all. */
export default function SetupWizard({ draft, onChange, onFinish }: Props) {
  const [step, setStep] = useState(0)
  const next = () => (step === STEPS - 1 ? onFinish() : setStep(step + 1))
  const quickStart = () => onFinish({ ...draft, ...randomLook(Math.random), company: draft.company.trim() || pickOne(QUICK_COMPANIES), founder: draft.founder.trim() || pickOne(QUICK_FOUNDERS) })
  const locked = step === 2 && hasLocks(draft)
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
            <p>Ofiste masanın başında sen oturacaksın. Karakterin sahnede, Ekip sayfasında ve Profil'de görünür; sonra Profil'den değiştirebilirsin.</p>
            <CharacterCreator look={draft} onChange={(look) => onChange({ ...draft, ...look })} />
          </>
        )}
        {step === 3 && (
          <>
            <h1>Kurucu geçmişin</h1>
            <p>Garajdan önce ne iş yapıyordun? Seçtiğin geçmiş oyun boyunca küçük bir avantaj verir.</p>
            <div className="background-cards" role="radiogroup" aria-label="Kurucu geçmişi">
              {BACKGROUNDS.map((card) => (
                <button key={card.label} type="button" role="radio" aria-checked={draft.archetype === card.id} className="background-card" onClick={() => onChange({ ...draft, archetype: card.id })}>
                  <span className="background-icon" aria-hidden="true">{card.icon}</span>
                  <span><strong>{card.label}</strong><em>{card.flavor}</em><small>{card.detail}</small></span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <footer className="wizard-foot">
        {locked && <small className="wizard-hint">Kilitli parçaları çıkarınca devam edebilirsin.</small>}
        <button type="button" className="primary-button" onClick={next} disabled={locked}>{step === 0 ? 'Başla' : step === STEPS - 1 ? 'Ofisi aç' : 'Devam'}</button>
        {step === 0 && <button type="button" className="secondary-button" onClick={quickStart}>Hızlı başla <small>(rastgele karakter, hemen oyna)</small></button>}
      </footer>
    </div>
  )
}
