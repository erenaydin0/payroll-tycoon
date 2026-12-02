import { useState } from 'react'
import './lists.css'
import type { GameAction, GameState } from '../game'
import { signedTl, tl } from '../format'
import { PlusIcon } from '../icons'
import SubHead from './SubHead'
import ConfirmChip from '../ConfirmChip'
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
  employeeErrorRate,
  founderErrorRate,
  loadBand,
  salaryTotal,
  utilizationPercent,
  workloadOf,
  SPECIALTIES,
  boardOpen,
  employeeSpecialty,
  founderSpecialty,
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
import EmptyState from '../EmptyState'
import Avatar from '../Avatar'
import { GOKSEL_LOOK, employeeLook, lookOf } from '../look'
import BoardSheet, { boardSummary } from './BoardSheet'
import { boardLoads } from '../portfolio'

type Props = { state: GameState; dispatch: (action: GameAction) => void }

export default function TeamScreen({ state, dispatch }: Props) {
  const pf = state.portfolio
  const [hiring, setHiring] = useState(false)
  const [board, setBoard] = useState(false)
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Ekip</h2></header>
        <EmptyState quip="Şimdilik ofiste bir sen, bir ben varız.">İlk ayı tamamlayınca ekibini kurabilirsin. Önce kendi başına çalışırsın.</EmptyState>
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
      <TeamSummary pf={pf} />
      <BoardCard pf={pf} firstWeek={firstWeek} onOpen={() => setBoard(true)} />
      {board && <BoardSheet state={state} dispatch={dispatch} onClose={() => setBoard(false)} />}
      <div className="card-list">
        <div className="client-card">
          <div className="member">
          {state.profile && <Avatar look={lookOf(state.profile)} scale={2} label={founderName} />}
          <div className="client-top"><div><strong>{founderName}</strong><small>Kurucu · {SPECIALTIES[founderSpecialty(pf)].label} uzmanı · kapasite {FOUNDER_CAPACITY + TRAINING_CAPACITY * pf.founderTrainings} · hata payı %{founderErrorRate(pf.history.length, pf.founderTrainings)}</small></div><span className="tag">Sen</span></div>
          </div>
          <WorkLoad pf={pf} personId="founder" />
        </div>
        {pf.employees.map((employee) => (
          <EmployeeCard key={employee.id} pf={pf} employee={employee} onFire={firstWeek ? () => dispatch({ type: 'FIRE_EMPLOYEE', employeeId: employee.id }) : undefined} />
        ))}
        {pf.level >= 2 && pf.employees.length === 0 && <EmptyState quip="Masalar boş, çay soğuyor. Birini işe al da dem tazelensin.">Masalar boş. Bir uzman al; aylık maaşı gider yazılır.</EmptyState>}
        {pf.level >= 2 && (
          <div className="client-card">
            <div className="member">
            <Avatar tekin scale={2} label="Tekir Abi" />
            <div className="client-top"><div><strong>Tekir Abi</strong><small>Çaycı · ofisin gönül ağası</small></div><span className={`tag${pf.tekin ? ' tag-ok' : ''}`}>{pf.tekin ? 'Ekipte' : tl(TEKIN_COST)}</span></div>
            </div>
            <div className="client-actions">
              <small>{pf.tekin ? 'Çay dağıtır, ofise hava katar. Maaşı yok.' : 'Tek seferlik ücretle işe alınır; aylık gideri yok. Çay olaylarını getirir.'}</small>
              {!pf.tekin && <button type="button" className="chip chip-solid" disabled={!firstWeek || state.cash < TEKIN_COST} onClick={() => dispatch({ type: 'HIRE_TEKIN' })}>İşe al</button>}
            </div>
            {pf.tekin && (
              <div className="tea-plan">
                <strong>Çay molası <HelpButton title="Çay molası"><p>Tekir Abi çay saatini sıklaştırınca ekibin morali yükselir ama o ay iş biraz yavaşlar. Moral yavaş değişir: yüksek moral kapasite ve hata payını iyileştirir, düşük moral kötüleştirir. Plan bir ay geçerli ve ay başında yapılır.</p></HelpButton></strong>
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
            <Avatar look={GOKSEL_LOOK} scale={2} label="Köksal Bey" />
            <div className="client-top"><div><strong>Köksal Bey</strong><small>Bordro analisti · ayrı masasında</small></div><span className="tag tag-ok">{tl(GOKSEL_SALARY)}/ay</span></div>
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

/** Entry to the work assignment board: how many clients have someone looking after them. */
function BoardCard({ pf, firstWeek, onOpen }: { pf: Portfolio; firstWeek: boolean; onOpen: () => void }) {
  if (pf.clients.length === 0 || !boardOpen(pf)) return null
  const { assigned, total } = boardSummary(pf)
  return (
    <div className="client-card board-card">
      <div className="board-person-top">
        <div className="board-person-name"><strong>İş dağıtımı</strong><small>{assigned > 0 ? `${assigned}/${total} müşterinin sorumlusu var · kalanı ortak havuzda` : 'Herkes ortak havuzdan çalışıyor'}</small></div>
      </div>
      <div className="client-actions">
        <small>{firstWeek ? 'Uzmanlığı uyan kişi işi daha hızlı ve az hatayla yapar.' : 'Dağıtım ay başında değişir.'}</small>
        <button type="button" className="chip chip-solid" onClick={onOpen}>{firstWeek ? 'Dağıt' : 'Gör'}</button>
      </div>
    </div>
  )
}

function TeamSummary({ pf }: { pf: Portfolio }) {
  if (pf.employees.length === 0) return null
  const average = Math.round(pf.employees.reduce((sum, e) => sum + e.morale, 0) / pf.employees.length)
  const unhappy = pf.employees.filter((e) => moraleBand(e.morale) === 'low')
  const jump = () => document.getElementById(`emp-${unhappy[0].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  return (
    <div className="team-summary" role="group" aria-label="Ekip özeti">
      <div className={`summary-cell morale-${moraleBand(average)}`}><small>Ort. moral</small><b>{average}</b></div>
      <div className="summary-cell"><small>Aylık maaş</small><b>{tl(salaryTotal(pf))}</b></div>
      {unhappy.length > 0 && <button type="button" className="summary-cell summary-warn" onClick={jump} aria-label={`${unhappy.length} kişinin morali düşük, ilkine git`}><small>Morali düşük</small><b>{unhappy.length} kişi ›</b></button>}
    </div>
  )
}

function EmployeeCard({ pf, employee, onFire }: { pf: Portfolio; employee: Employee; onFire?: () => void }) {
  const a = ARCHETYPES[employee.archetype]
  const pairs = mentorships(pf.employees)
  const mentored = pairs.has(employee.id)
  const firstWord = (name?: string) => (name ?? '').split(' ')[0]
  return (
    <div className="client-card" id={`emp-${employee.id}`}>
      <div className="member">
      <Avatar look={employeeLook(employee.name)} scale={2} label={employee.name} />
      <div className="client-top"><div><strong>{employee.name}</strong><small>{a.label} · {SPECIALTIES[employeeSpecialty(employee)].label} uzmanı · {employee.tenure} aydır ekipte · {TRAITS[employee.trait].label}</small>
          <span className="level-row" aria-label={`Unvan: ${titleOf(employee.level)}`}><b>{titleOf(employee.level)}</b> {'★'.repeat(employee.level)}{'☆'.repeat(MAX_LEVEL - employee.level)}</span></div><span className="tag tag-ok">{tl(employee.salary)}/ay</span></div>
      </div>
      {pairs.has(employee.id) && <span className="effect-tag effect-high">Mentoru: {firstWord(pf.employees.find((e) => e.id === pairs.get(employee.id))?.name)} · kapasite +{MENTEE_CAPACITY}, hata payı −{MENTEE_ERROR}</span>}
      {Array.from(pairs.values()).includes(employee.id) && <span className="effect-tag effect-mid">Mentorluk veriyor: {firstWord(pf.employees.find((e) => pairs.get(e.id) === employee.id)?.name)} · kapasite −{MENTOR_CAPACITY}</span>}
      <div className={`morale morale-${moraleBand(employee.morale)}`} aria-label={`Moral ${employee.morale}`}>Moral <i><b style={{ width: `${employee.morale}%` }} /></i> {employee.morale}</div>
      {moraleEffectText(employee.morale) && <span className={`effect-tag effect-${moraleBand(employee.morale)}`}>{moraleEffectText(employee.morale)}</span>}
      {pf.tea > 0 && <span className="effect-tag effect-mid">☕ {TEA_PLANS[pf.tea].label}: bu ay kapasite −{TEA_PLANS[pf.tea].capacity} (ekip), ay sonu +{TEA_PLANS[pf.tea].morale} moral</span>}
      <small className="muted">{TRAITS[employee.trait].blurb} {employee.level >= MAX_LEVEL ? 'Ekibin ustası.' : eligibleForPromotion(employee, mentored) ? 'Terfi bekliyor: yakında bir kart gelebilir.' : employee.morale < 50 && monthsToPromotion(employee, mentored) === 0 ? 'Terfi için morali yükselmeli.' : `Terfiye ${monthsToPromotion(employee, mentored)} ay var.`}</small>
      <WorkLoad pf={pf} personId={employee.id} />
      <div className="client-actions">
        <small>Hata payı %{employeeErrorRate(employee, false)}{pf.employees.findIndex((e) => e.id === employee.id) < sharedPeople(pf.employees.length, pf.desks) ? ' · ortak masa' : ''}</small>
        {onFire && <ConfirmChip label="İşten çıkar" onConfirm={onFire} />}
      </div>
    </div>
  )
}

type Sort = 'capacity' | 'salary' | 'value'

function HireView({ state, pf, dispatch, back }: { state: GameState; pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const [sort, setSort] = useState<Sort>('value')
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const full = pf.employees.length >= SEATS[pf.level]
  const noDesk = pf.employees.length >= PEOPLE_PER_DESK * pf.desks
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
      {pf.week !== 1 && <p className="screen-note">İşe alım ay başında yapılır.</p>}
      {noDesk && !full && <p className="screen-note">Masalar dolu: işe almak için önce Ekip sayfasından bir masa al.</p>}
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
              <small className="muted"><b>Unvanı: {titleOf(START_LEVEL[c.archetype] ?? 1)}.</b> <b>Uzmanlık: {SPECIALTIES[employeeSpecialty(c)].label}.</b> <b>{TRAITS[c.trait].label}:</b> {TRAITS[c.trait].blurb} {a.blurb} Başlangıç hata payı %{employeeErrorRate({ ...c, tenure: 0, trainings: 0, morale: MORALE_START, level: 1 }, false)}.</small>
              <div className="client-actions">
                <small className={`impact impact-${loadBand(after)}`}>Doluluk %{utilizationPercent(workload, capacity)} → %{after} · gider {signedTl(-c.salary)}</small>
                <button type="button" className="chip chip-solid" disabled={full || noDesk || pf.week !== 1 || !!pf.event} onClick={() => { dispatch({ type: 'HIRE_EMPLOYEE', candidateId: c.id }); back() }}>İşe al</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** A faint line under a person: the work assigned to them on the board against their monthly capacity. */
function WorkLoad({ pf, personId }: { pf: Portfolio; personId: string }) {
  if (pf.employees.length === 0) return null
  const row = boardLoads(pf).find((r) => r.person.id === personId)
  if (!row) return null
  const pct = row.capacity > 0 ? Math.min(100, Math.round((row.used / row.capacity) * 100)) : 0
  return (
    <div className="workload" aria-label={`İş ${row.used}, kapasite ${row.capacity}`}>
      <span>İş {row.used} / kapasite {row.capacity}</span>
      <i><b style={{ width: `${pct}%` }} /></i>
      <span>{row.clients.length ? `${row.clients.length} müşteri` : 'ortak havuz'}</span>
    </div>
  )
}
