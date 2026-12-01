import { useState } from 'react'
import type { GameAction, GameState } from '../game'
import { signedTl, tl } from '../format'
import { BackIcon, PlusIcon } from '../icons'
import {
  ARCHETYPES,
  sharedPeople,
  FOUNDER_CAPACITY,
  GOKSEL_CAPACITY,
  GOKSEL_ERROR,
  GOKSEL_SALARY,
  SEATS,
  TEKIN_COST,
  capacityOf,
  employeeCapacity,
  employeeErrorRate,
  founderErrorRate,
  loadBand,
  salaryTotal,
  utilizationPercent,
  workloadOf,
  type Candidate,
  type Employee,
  type Portfolio,
} from '../portfolio'
import { TRAINING_CAPACITY } from '../shop'
import UpgradeCard from '../UpgradeCard'
import DevPanel from './DevPanel'
import BranchPanel from './BranchPanel'
import { titleOf, INTERN_CAPACITY, INTERN_PAY, MAX_LEVEL, MENTEE_CAPACITY, MENTEE_ERROR, MENTOR_CAPACITY, MORALE_START, START_LEVEL, TEA_PLANS, TRAITS, eligibleForPromotion, mentorships, monthsToPromotion, moraleBand, moraleEffectText } from '../crew'
import { PEOPLE_PER_DESK, deskCost } from '../shop'
import HelpButton from '../HelpButton'
import Avatar from '../Avatar'
import { GOKSEL_LOOK, employeeLook, lookOf } from '../look'

type Props = { state: GameState; dispatch: (action: GameAction) => void }

export default function TeamScreen({ state, dispatch }: Props) {
  const pf = state.portfolio
  const [hiring, setHiring] = useState(false)
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Ekip</h2></header>
        <p className="empty-note">İlk ayı tamamlayınca ekibini kurabilirsin. Önce kendi başına çalışırsın.</p>
      </div>
    )
  }
  if (hiring) return <HireView state={state} pf={pf} dispatch={dispatch} back={() => setHiring(false)} />
  const firstWeek = pf.week === 1
  const founderName = state.profile?.founderName ?? 'Kurucu'
  return (
    <div className="screen">
      <header className="screen-head">
        <h2>Ekip</h2>
        <button type="button" className="head-action" onClick={() => setHiring(true)}><PlusIcon /> İşe al</button>
      </header>
      <div className="card-list">
        <div className="client-card member">
          {state.profile && <Avatar look={lookOf(state.profile)} scale={2} label={founderName} />}
          <div className="client-top"><div><strong>{founderName}</strong><small>Kurucu · kapasite {FOUNDER_CAPACITY + TRAINING_CAPACITY * pf.founderTrainings} · hata payı %{founderErrorRate(pf.history.length, pf.founderTrainings)}</small></div><span className="tag">Sen</span></div>
        </div>
        {pf.employees.map((employee) => (
          <EmployeeCard key={employee.id} pf={pf} employee={employee} onFire={firstWeek ? () => dispatch({ type: 'FIRE_EMPLOYEE', employeeId: employee.id }) : undefined} />
        ))}
        {pf.level >= 2 && pf.employees.length === 0 && <p className="empty-note">Masalar boş. Bir uzman al; aylık maaşı gider yazılır.</p>}
        {pf.level >= 2 && (
          <div className="client-card">
            <div className="member">
            <Avatar tekin scale={2} label="Tekin Abi" />
            <div className="client-top"><div><strong>Tekin Abi</strong><small>Çaycı · ofisin gönül ağası</small></div><span className={`tag${pf.tekin ? ' tag-ok' : ''}`}>{pf.tekin ? 'Ekipte' : tl(TEKIN_COST)}</span></div>
            </div>
            <div className="client-actions">
              <small>{pf.tekin ? 'Çay dağıtır, ofise hava katar. Maaşı yok.' : 'Tek seferlik ücretle işe alınır; aylık gideri yok. Çay olaylarını getirir.'}</small>
              {!pf.tekin && <button type="button" className="chip chip-solid" disabled={!firstWeek || state.cash < TEKIN_COST} onClick={() => dispatch({ type: 'HIRE_TEKIN' })}>İşe al</button>}
            </div>
            {pf.tekin && (
              <div className="tea-plan">
                <strong>Çay molası <HelpButton title="Çay molası"><p>Tekin Abi çay saatini sıklaştırınca ekibin morali yükselir ama o ay iş biraz yavaşlar. Moral yavaş değişir: yüksek moral kapasite ve hata payını iyileştirir, düşük moral kötüleştirir. Plan bir ay geçerli ve ayın ilk haftasında yapılır.</p></HelpButton></strong>
                {pf.tea > 0 ? <small>Bu ay: {TEA_PLANS[pf.tea].label}.</small> : (
                  <div className="tea-options">
                    {TEA_PLANS.slice(1).map((plan, index) => (
                      <button key={plan.label} type="button" className="chip" disabled={!firstWeek || state.cash < plan.cost || pf.employees.length === 0} onClick={() => dispatch({ type: 'SET_TEA', level: index + 1 })}>{plan.label} · {tl(plan.cost)} · +{plan.morale} moral, −{plan.capacity} kap.</button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <p className="screen-note">
        {pf.level === 1 ? 'Bu ofiste çalışan koltuğu yok (0 koltuk). 2. seviye ofiste 2 koltuk açılır.' : `Koltuk ${pf.employees.length}/${SEATS[pf.level]} · ekip kapasitesi ${capacityOf(pf)} · aylık maaş ${tl(salaryTotal(pf))}`}
      </p>
      {pf.intern > 0 && (
        <div className="client-card">
          <div className="client-top"><div><strong>Stajyer</strong><small>{pf.intern} ay daha çalışacak · kapasite +{INTERN_CAPACITY}</small></div><span className="tag tag-ok">{tl(INTERN_PAY)}/ay</span></div>
          <small className="muted">Yılda bir gelen öğrenci stajyer. Staj bitince ayrılır; bir sonraki yıl yeni bir başvuru gelir.</small>
        </div>
      )}
      {pf.goksel && (
        <div className="client-card">
          <div className="member">
            <Avatar look={GOKSEL_LOOK} scale={2} label="Göksel Bey" />
            <div className="client-top"><div><strong>Göksel Bey</strong><small>Bordro analisti · ayrı masasında</small></div><span className="tag tag-ok">{tl(GOKSEL_SALARY)}/ay</span></div>
          </div>
          <small className="muted">Dosyaları sadeleştirir: kapasite +{GOKSEL_CAPACITY} puan eşdeğeri, hata payı −{GOKSEL_ERROR}. Aylık sabit maaşı her ay giderlere yazılır.</small>
        </div>
      )}
      {pf.level >= 2 && (
        <div className="client-card desk-card">
          <div className="client-top"><div><strong>Çalışan masaları</strong><small>{pf.desks}/{SEATS[pf.level]} masa · {pf.employees.length}/{PEOPLE_PER_DESK * pf.desks} yer dolu · bir masada en fazla {PEOPLE_PER_DESK} kişi</small></div><span className="tag">{pf.desks >= SEATS[pf.level] ? 'Tamam' : tl(deskCost(pf.desks))}</span></div>
          <div className="client-actions">
            <small>{sharedPeople(pf.employees.length, pf.desks) > 0 ? `${sharedPeople(pf.employees.length, pf.desks)} kişi masa paylaşıyor: kapasiteleri %5 düşer, moralleri biraz bozulur.` : 'Herkesin kendi masası var.'}</small>
            {pf.desks < SEATS[pf.level] && <button type="button" className="chip chip-solid" disabled={!firstWeek || state.cash < deskCost(pf.desks)} onClick={() => dispatch({ type: 'BUY_DESK' })}>Masa al</button>}
          </div>
        </div>
      )}
      {pf.level < 3 && <UpgradeCard state={state} dispatch={dispatch} open={firstWeek} />}
      {pf.level >= 5 && <DevPanel state={state} dispatch={dispatch} />}
      {pf.level >= 5 && <BranchPanel state={state} dispatch={dispatch} />}
    </div>
  )
}

function EmployeeCard({ pf, employee, onFire }: { pf: Portfolio; employee: Employee; onFire?: () => void }) {
  const a = ARCHETYPES[employee.archetype]
  const pairs = mentorships(pf.employees)
  const mentored = pairs.has(employee.id)
  const firstWord = (name?: string) => (name ?? '').split(' ')[0]
  return (
    <div className="client-card">
      <div className="member">
      <Avatar look={employeeLook(employee.name)} scale={2} label={employee.name} />
      <div className="client-top"><div><strong>{employee.name}</strong><small>{a.label} · {employee.tenure} aydır ekipte · {TRAITS[employee.trait].label}</small>
          <span className="level-row" aria-label={`Unvan: ${titleOf(employee.level)}`}><b>{titleOf(employee.level)}</b> {'★'.repeat(employee.level)}{'☆'.repeat(MAX_LEVEL - employee.level)}</span></div><span className="tag tag-ok">{tl(employee.salary)}/ay</span></div>
      </div>
      {pairs.has(employee.id) && <span className="effect-tag effect-high">Mentoru: {firstWord(pf.employees.find((e) => e.id === pairs.get(employee.id))?.name)} · kapasite +{MENTEE_CAPACITY}, hata payı −{MENTEE_ERROR}</span>}
      {Array.from(pairs.values()).includes(employee.id) && <span className="effect-tag effect-mid">Mentorluk veriyor: {firstWord(pf.employees.find((e) => pairs.get(e.id) === employee.id)?.name)} · kapasite −{MENTOR_CAPACITY}</span>}
      <div className={`morale morale-${moraleBand(employee.morale)}`} aria-label={`Moral ${employee.morale}`}>Moral <i><b style={{ width: `${employee.morale}%` }} /></i> {employee.morale}</div>
      {moraleEffectText(employee.morale) && <span className={`effect-tag effect-${moraleBand(employee.morale)}`}>{moraleEffectText(employee.morale)}</span>}
      {pf.tea > 0 && <span className="effect-tag effect-mid">☕ {TEA_PLANS[pf.tea].label}: bu ay kapasite −{TEA_PLANS[pf.tea].capacity} (ekip), ay sonu +{TEA_PLANS[pf.tea].morale} moral</span>}
      <small className="muted">{TRAITS[employee.trait].blurb} {employee.level >= MAX_LEVEL ? 'Ekibin ustası.' : eligibleForPromotion(employee, mentored) ? 'Terfi bekliyor: yakında bir kart gelebilir.' : employee.morale < 50 && monthsToPromotion(employee, mentored) === 0 ? 'Terfi için morali yükselmeli.' : `Terfiye ${monthsToPromotion(employee, mentored)} ay var.`}</small>
      <div className="client-actions">
        <small>Kapasite {employeeCapacity(pf, employee)}{pf.employees.findIndex((e) => e.id === employee.id) < sharedPeople(pf.employees.length, pf.desks) ? ' (ortak masa)' : ''} · hata payı %{employeeErrorRate(employee, false)}</small>
        {onFire && <button type="button" className="chip chip-quiet" onClick={onFire}>İşten çıkar</button>}
      </div>
    </div>
  )
}

function SubHead({ title, back }: { title: string; back: () => void }) {
  return <header className="screen-head"><button type="button" className="back-button" onClick={back} aria-label="Geri"><BackIcon /></button><h2>{title}</h2></header>
}

type Sort = 'capacity' | 'salary' | 'value'

function HireView({ state, pf, dispatch, back }: { state: GameState; pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const [sort, setSort] = useState<Sort>('value')
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const full = pf.employees.length >= SEATS[pf.level]
  const sorted: Candidate[] = [...pf.candidates].sort((a, b) =>
    sort === 'capacity' ? b.capacity - a.capacity : sort === 'salary' ? a.salary - b.salary : b.capacity / b.salary - a.capacity / a.salary)

  if (pf.level < 2) {
    return (
      <div className="screen">
        <SubHead title="İşe al" back={back} />
        <UpgradeCard state={state} dispatch={dispatch} open={pf.week === 1} />
      </div>
    )
  }

  return (
    <div className="screen">
      <SubHead title="İşe al" back={back} />
      <div className="chips" role="group" aria-label="Sırala">
        {([['value', 'Verim'], ['capacity', 'Kapasite'], ['salary', 'Maaş']] as const).map(([id, label]) => (
          <button key={id} type="button" className="chip" aria-pressed={sort === id} onClick={() => setSort(id)}>{label}</button>
        ))}
      </div>
      {pf.week !== 1 && <p className="screen-note">İşe alım ayın ilk haftasında yapılır.</p>}
      {pf.employees.length >= PEOPLE_PER_DESK * pf.desks && !full && <p className="screen-note">Masalar dolu: işe almak için önce Ekip sayfasından bir masa al.</p>}
      {full && <p className="screen-note">Koltuklar dolu: bu ofiste en fazla {SEATS[pf.level]} çalışan. Birini işten çıkarıp yenisini alabilirsin.</p>}
      <div className="card-list">
        {sorted.map((c) => {
          const a = ARCHETYPES[c.archetype]
          const next = capacityOf({ ...pf, employees: [...pf.employees, { ...c, tenure: 0, trainings: 0, morale: MORALE_START, level: 1 }] })
          const after = utilizationPercent(workload, next)
          return (
            <div key={c.id} className="offer-card">
              <div className="member">
                <Avatar look={employeeLook(c.name)} scale={2} label={c.name} />
                <div className="client-top"><div><strong>{c.name}</strong><small>{a.label}</small></div><span className="tag">{tl(c.salary)}/ay</span></div>
              </div>
              <div className="stat-bars">
                <label>Kapasite <b>{c.capacity}</b><span className="bar bar-small"><span style={{ width: `${(c.capacity / 48) * 100}%` }} /></span></label>
                <label>Maaş <b>{tl(c.salary)}</b><span className="bar bar-small bar-warm"><span style={{ width: `${(c.salary / 190_000) * 100}%` }} /></span></label>
              </div>
              <small className="muted"><b>Unvanı: {titleOf(START_LEVEL[c.archetype] ?? 1)}.</b> <b>{TRAITS[c.trait].label}:</b> {TRAITS[c.trait].blurb} {a.blurb} Başlangıç hata payı %{employeeErrorRate({ ...c, tenure: 0, trainings: 0, morale: MORALE_START, level: 1 }, false)}.</small>
              <div className="client-actions">
                <small className={`impact impact-${loadBand(after)}`}>Doluluk %{utilizationPercent(workload, capacity)} → %{after} · gider {signedTl(-c.salary)}</small>
                <button type="button" className="chip chip-solid" disabled={full || pf.week !== 1} onClick={() => { dispatch({ type: 'HIRE_EMPLOYEE', candidateId: c.id }); back() }}>İşe al</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
