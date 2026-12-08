import { useState } from 'react'
import { sbText, tl } from '../format'
import { INTERN_CAPACITY, MENTEE_CAPACITY, MENTOR_CAPACITY, TEA_BREAK_CAPACITY_PERCENT, TEA_BREAK_MORALE, TEA_BREAK_WEEK, TEA_PLANS, TRAITS, mentorships, moraleEffectText, titleOf } from '../crew'
import { ARCHETYPES, FATIGUE_LOAD_PERCENT, FATIGUE_LOSS_PERCENT, FOUNDER_CAPACITY, SPECIALTIES, activeAssignments, catalogEntry, employeeCapacity, employeeSpecialty, founderCapacity, founderSpecialty, nominalLoadPercent, type Portfolio, type SpecialtyId } from '../portfolio'
import { KOKSAL } from '../portfolio/castRules'
import { koksalPay, internMonthlyPay } from '../prices'
import { lookFor, type Look } from '../look'
import Avatar, { type NamedPerson } from '../Avatar'
import { castView } from '../portfolio/castRows'
import { isStaffId } from '../portfolio/staff'
import type { GameState } from '../game'

/** One-liners shown when a person in the scene is tapped; a new one each time. */
const QUIPS: Record<string, readonly string[]> = {
  founder: ['"Bu ay da maaşlar zamanında yatacak. Yatacak, değil mi?"', '"Garajdan buraya geldik, daha da gideriz."', '"Bir SGK bildirgesi daha, bir çay daha."'],
  tekir: ['"Çay taze, demlik dolu. Bordro bekler, çay beklemez."', '"Abi bir şeker mi iki şeker mi, söyle de karışmasın."', '"Ben otuz yıldır çay veriyorum, bu ofis gibisini görmedim."', '"Kim ince belli istedi? Hepsi aynı anda istedi."'],
  koksal: ['"Bu puantajı sadeleştirirsek herkes rahat eder."', '"Excel\'de makro gördüm mü içim rahatlar."', '"Gözlüğü takınca kesinti hatası kaçmaz."'],
  nermin: ['"Beyannameyi ben veririm, siz faturaları unutmayın."', '"Teşvik takvimini kaçırmayalım."', '"Kurumlar vergisinde indirimi hak ettik."'],
  cem: ['"Bilgisayarlar benden sorulur."', '"Yedeği aldım mı? Aldım tabii."', '"Sunucu mu çöktü? Yok, kablo."'],
  elif: ['"Arayan müşteriyi ben karşılarım."', '"Ziyaretçi geldi, çay söyleyeyim."', '"Randevu defteri tıkır tıkır."'],
  derya: ['"Kadro güçlü, ama kimin morali düşük, bakmak lazım."', '"İyi aday kapıdan bir kez girer."', '"Bir görüşme, çoğu istifayı önler."'],
  intern: ['"Bu bordro neden üç sayfa? Sormam yasak mı?"', '"Fotokopi makinesiyle aramız iyi."', '"Staj defterime ne yazayım sizce?"'],
  low: ['"Biraz yoruldum açıkçası."', '"Bu ay mesai bitmedi bir türlü."', '"Bir çay molası iyi gelirdi."'],
  high: ['"Bugün iyi gidiyor, dosyalar akıyor!"', '"Bu ekiple çalışmak güzel."', '"Ay sonunu iple çekiyorum."'],
  mid: ['"Bordrolar sırada, sorun yok."', '"Bir müşteri yine son gün evrak yolladı."', '"Kahve mi çay mı, bugün ikisi de."'],
}

/** Portrait and a one-liner above the person's numbers. */
export function PersonCard({ state, look, personId }: { state: GameState; look: Look; personId: string }) {
  const employee = state.portfolio?.employees.find((item) => item.id === personId)
  const kind = personId === 'founder' || personId === 'tekir' || personId === 'koksal' || personId === 'intern' || isStaffId(personId)
    ? personId
    : employee ? (employee.morale < 40 ? 'low' : employee.morale >= 75 ? 'high' : 'mid') : 'mid'
  const [pick] = useState(() => Math.random())
  const lines = QUIPS[kind]
  const quip = lines[Math.floor(pick * lines.length)]
  const portrait = personId === 'tekir' ? <Avatar person="tekir" scale={2} label="Tekir Abi" />
    : personId === 'founder' ? <Avatar look={look} scale={2} label={state.profile?.founderName ?? 'Kurucu'} />
    : personId === 'koksal' ? <Avatar person="koksal" scale={2} label="Köksal Bey" />
    : isStaffId(personId) ? <Avatar person={personId as NamedPerson} scale={2} label={castView(state).rows.find((row) => row.id === personId)?.name} />
    : employee ? <Avatar look={lookFor(employee)} scale={2} label={employee.name} /> : null
  return (
    <div className="person-card">
      {portrait}
      <p className="person-quip">{quip}</p>
      {employee && <dl className="scene-facts person-pay"><div><dt>Maaş</dt><dd>{tl(employee.salary)} / ay</dd></div></dl>}
    </div>
  )
}

/** The numbers behind a person in the scene: capacity, morale, tea plan, analyst or intern terms. */
export function PersonDetails({ state, personId }: { state: GameState; personId: string }) {
  const pf = state.portfolio
  if (personId === 'founder') {
    const trainings = pf?.founderTrainings ?? 0
    return <div className="scene-detail"><h3>{state.profile?.founderName ?? 'Kurucu'}</h3><p>Kurucu · kendi bordro ofisinin yöneticisi</p><dl className="scene-facts"><div><dt>Temel kapasite</dt><dd>{sbText(pf ? founderCapacity(pf) : FOUNDER_CAPACITY)}/ay</dd></div><div><dt>Alınan kurs</dt><dd>{trainings}/3</dd></div></dl>{pf && <BoardLine pf={pf} personId="founder" specialty={founderSpecialty(pf)} />}</div>
  }
  if (personId === 'tekir') {
    if (!pf?.tekir) return <p>Tekir Abi henüz ofiste çalışmıyor.</p>
    const tea = TEA_PLANS[pf.tea]
    return <div className="scene-detail"><h3>Tekir Abi</h3><p>Ofis destekçisi · bu ayın çay planını hazırlıyor.</p><dl className="scene-facts"><div><dt>Çay planı</dt><dd>{tea.label}</dd></div><div><dt>Ekip kapasitesi etkisi</dt><dd>{tea.capacityPercent ? `−%${tea.capacityPercent}` : 'Değişmiyor'}</dd></div><div><dt>Ay sonu moral etkisi</dt><dd>{tea.morale ? `+${tea.morale} puan` : 'Değişmiyor'}</dd></div></dl><p className="screen-note">{TEA_BREAK_WEEK}. hafta ekip molası · +{TEA_BREAK_MORALE} moral, −%{TEA_BREAK_CAPACITY_PERCENT} haftalık kapasite.</p></div>
  }
  if (personId === 'koksal') {
    return <div className="scene-detail"><h3>Köksal Bey</h3><p>Genel müdür yardımcısı · bütün ekibi hızlandırır.</p><dl className="scene-facts"><div><dt>Ekip kapasitesi</dt><dd>+%{KOKSAL.capacityPercent}</dd></div><div><dt>Sabit aylık gider</dt><dd>{pf ? tl(koksalPay(pf, state.month)) : '–'}</dd></div></dl><p className="screen-note">Hata payı −{KOKSAL.error} · holding ve kurumsal dosyalarda ayrıca −{KOKSAL.shield} puan.</p></div>
  }
  if (isStaffId(personId)) {
    const row = castView(state).rows.find((r) => r.id === personId)
    if (!row || !row.hired) return <p>Bu karakter henüz ofiste çalışmıyor.</p>
    return <div className="scene-detail"><h3>{row.name}</h3><p>{row.role} · {row.seat ? 'kadroda bir masası var' : 'dışarıdan çalışır'}</p><ul className="scene-modifiers">{row.does.map((line) => <li key={line}>{line}</li>)}</ul><dl className="scene-facts"><div><dt>{row.seat ? 'Aylık brüt maaş' : 'Aylık ücret'}</dt><dd>{tl(row.monthly)}</dd></div></dl></div>
  }
  if (personId === 'intern') {
    const months = pf?.intern ?? 0
    return <div className="scene-detail"><h3>Stajyer</h3><p>Geçici ekip arkadaşı · kalan süre {months} ay.</p><dl className="scene-facts"><div><dt>Ofis kapasitesi katkısı</dt><dd>+{sbText(INTERN_CAPACITY)}/ay</dd></div><div><dt>Aylık gider</dt><dd>{pf ? tl(internMonthlyPay(pf, state.month)) : '–'}</dd></div></dl><p className="screen-note">Stajyer kapasitesi ortak havuza eklenir; kişisel iş ataması yapılmaz.</p></div>
  }
  const employee = pf?.employees.find((item) => item.id === personId)
  if (!pf || !employee) return <p>Bu ekip üyesi artık ofiste değil.</p>
  const pairs = mentorships(pf.employees)
  const mentor = pairs.get(employee.id)
  const isMentor = [...pairs.values()].includes(employee.id)
  const load = nominalLoadPercent(pf) // the same measure the rules use for fatigue (overtime left out)
  const rawCapacity = employeeCapacity(pf, employee)
  const fatigued = employee.archetype === 'tired' && load > FATIGUE_LOAD_PERCENT
  const capacity = fatigued ? rawCapacity - Math.floor((rawCapacity * FATIGUE_LOSS_PERCENT) / 100) : rawCapacity
  const reasons = [
    TRAITS[employee.trait].blurb,
    employee.trainings > 0 ? `${employee.trainings} kurs` : '',
    mentor ? `Mentorluk alan · kapasite +${sbText(MENTEE_CAPACITY)}` : '',
    isMentor ? `Mentorluk veren · kapasite −${sbText(MENTOR_CAPACITY)}` : '',
    moraleEffectText(employee.morale),
    fatigued ? `Doluluk %${load} · yorgun çalışan kapasitesi −%${FATIGUE_LOSS_PERCENT}` : '',
  ].filter(Boolean)
  return <div className="scene-detail"><h3>{employee.name}</h3><p>{ARCHETYPES[employee.archetype].label} · {titleOf(employee.level)}</p><dl className="scene-facts"><div><dt>Moral</dt><dd>{employee.morale}/100</dd></div><div><dt>Kapasite katkısı</dt><dd>{sbText(capacity)}/ay · ekip havuzu</dd></div><div><dt>Deneyim</dt><dd>{employee.tenure} ay · {employee.trainings} kurs</dd></div></dl><ul className="scene-modifiers">{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul><BoardLine pf={pf} personId={employee.id} specialty={employeeSpecialty(employee)} /></div>
}

/** Specialty and the clients this person is assigned to on the work board. */
function BoardLine({ pf, personId, specialty }: { pf: Portfolio; personId: string; specialty: SpecialtyId }) {
  const mine = [...activeAssignments(pf)].filter(([, who]) => who === personId).map(([id]) => catalogEntry(id)?.name ?? id)
  return (
    <p className="screen-note">
      Uzmanlık: {SPECIALTIES[specialty].label}. {mine.length ? `İş dağıtımında: ${mine.join(', ')}. Kalan kapasitesi ortak havuza gider.` : 'Kendisine atanmış müşteri yok; kapasitesi ortak havuzda.'}
    </p>
  )
}
