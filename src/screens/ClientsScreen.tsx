import { useState } from 'react'
import { CLIENT, type GameAction, type GameState } from '../game'
import { signedTl, tl } from '../format'
import { BackIcon, PlusIcon } from '../icons'
import {
  ARCHETYPES,
  FOUNDER_CAPACITY,
  MAX_CLIENTS,
  MAX_EMPLOYEES,
  SEATS,
  MOVE_COST,
  RENT,
  UPGRADE_MIN_CASH,
  UPGRADE_MIN_CLIENTS,
  capacityOf,
  catalogEntry,
  clientFee,
  clientWorkload,
  employeeCapacity,
  employeeErrorRate,
  founderErrorRate,
  feeFor,
  loadBand,
  newClient,
  salaryTotal,
  upgradeStatus,
  utilizationPercent,
  weekPlan,
  workloadFor,
  workloadOf,
  type Candidate,
  type Employee,
  type Portfolio,
} from '../portfolio'
import { TRAINING_CAPACITY } from '../shop'
import HelpButton from '../HelpButton'

type Props = { state: GameState; dispatch: (action: GameAction) => void }
type View = 'main' | 'offers' | 'hire'

export default function ClientsScreen({ state, dispatch }: Props) {
  const pf = state.portfolio
  const [view, setView] = useState<View>('main')

  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Müşteriler</h2></header>
        <div className="client-card">
          <div className="client-top"><div><strong>{CLIENT.name}</strong><small>İlk müşterin · aylık {tl(state.invoice.amount)}</small></div></div>
        </div>
        <p className="empty-note">İlk ayı tamamlayınca portföy açılır: birden fazla müşteri, ödeme günleri ve ekip kurma burada olacak.</p>
      </div>
    )
  }

  if (view === 'offers') return <OffersView state={state} pf={pf} dispatch={dispatch} back={() => setView('main')} />
  if (view === 'hire') return <HireView state={state} pf={pf} dispatch={dispatch} back={() => setView('main')} />

  const firstWeek = pf.week === 1
  const offers = firstWeek ? pf.offerIds.length : 0
  const founderName = state.profile?.founderName ?? 'Kurucu'
  return (
    <div className="screen">
      <header className="screen-head">
        <h2>Müşteriler</h2>
        <button type="button" className="head-action" disabled={!firstWeek} onClick={() => setView('offers')}>
          <PlusIcon /> Yeni müşteri{offers > 0 && <b className="tab-badge">{offers}</b>}
        </button>
      </header>
      {!firstWeek && <p className="screen-note">Yeni müşteri ve işe alım ayın ilk haftasında yapılır.</p>}
      {pf.clients.length > 0 && state.phase === 'week' && (
        <p className="screen-note">{pf.priorityId ? `Bu hafta öncelik: ${catalogEntry(pf.priorityId)?.name}.` : 'Bir müşteriye “Öncelik ata” dersen bu hafta işin ilk payı ona gider.'} <HelpButton title="Öncelik"><p>Haftalık kapasite önce öncelikli müşteriye, sonra ödeme günü en yakın olana dağıtılır. Ödeme günü kaçacak bir müşteriyi öne almak gecikmeyi (ve itibar kaybını) önler.</p><p>Öncelik her ay başında sıfırlanır.</p></HelpButton></p>
      )}
      {pf.clients.length === 0 && <p className="empty-note">Aktif müşterin yok. Gelir olmadan giderler kasayı eritir.</p>}
      <div className="card-list">
        {pf.clients.map((client) => {
          const entry = catalogEntry(client.id)!
          const workload = clientWorkload(client)
          const done = workload - client.remaining
          const isPriority = pf.priorityId === client.id
          return (
            <div key={client.id} className={`client-card${isPriority ? ' is-priority' : ''}`}>
              <div className="client-top">
                <div><strong>{entry.name}</strong><small>{client.payrolls} bordro · {tl(clientFee(client))}/ay · ödeme günü {entry.deadline}. hafta</small></div>
                {client.settled ? <span className="tag tag-ok">Teslim edildi</span> : client.late ? <span className="tag tag-warn">Gecikti</span> : client.lateStreak > 0 ? <span className="tag tag-warn">Geçen ay gecikti</span> : null}
              </div>
              <div className="bar bar-small" role="progressbar" aria-label={`${entry.name} ilerleme`} aria-valuemin={0} aria-valuemax={workload} aria-valuenow={done}><span style={{ width: `${(done / workload) * 100}%` }} /></div>
              <div className="client-actions">
                <small>{client.settled ? `Tahsil edildi ${tl(client.paid)}` : `Kalan ${client.remaining}/${workload} puan`}</small>
                <div>
                  {!client.settled && state.phase === 'week' && <button type="button" className="chip" aria-pressed={isPriority} onClick={() => dispatch({ type: 'SET_PRIORITY', clientId: isPriority ? null : client.id })}>{isPriority ? '★ Öncelikli' : '☆ Öncelik ata'}</button>}
                  {firstWeek && <button type="button" className="chip chip-quiet" onClick={() => dispatch({ type: 'DROP_CLIENT', clientId: client.id })}>Bitir</button>}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <header className="screen-head screen-head-sub">
        <h2>Ekip</h2>
        <button type="button" className="head-action" onClick={() => setView('hire')}><PlusIcon /> İşe al</button>
      </header>
      <div className="card-list">
        <div className="client-card">
          <div className="client-top"><div><strong>{founderName}</strong><small>Kurucu · kapasite {FOUNDER_CAPACITY + TRAINING_CAPACITY * pf.founderTrainings} · hata payı %{founderErrorRate(pf.history.length, pf.founderTrainings)}</small></div><span className="tag">Sen</span></div>
        </div>
        {pf.employees.map((employee) => (
          <EmployeeCard key={employee.id} pf={pf} employee={employee} onFire={firstWeek ? () => dispatch({ type: 'FIRE_EMPLOYEE', employeeId: employee.id }) : undefined} />
        ))}
        {pf.level >= 2 && pf.employees.length === 0 && <p className="empty-note">Masalar boş. Bir uzman al; aylık maaşı gider yazılır.</p>}
      </div>
      <p className="screen-note">
        {pf.level === 1 ? 'Bu ofiste çalışan koltuğu yok (0 koltuk). 2. seviye ofiste 2 koltuk açılır.' : `Koltuk ${pf.employees.length}/${SEATS[pf.level]} · ekip kapasitesi ${capacityOf(pf)} · aylık maaş ${tl(salaryTotal(pf))}${pf.employees.length >= 2 ? ' · iki kişi bir masayı paylaşıyor (×0,95)' : ''}`}
      </p>
    </div>
  )
}

function EmployeeCard({ pf, employee, onFire }: { pf: Portfolio; employee: Employee; onFire?: () => void }) {
  const a = ARCHETYPES[employee.archetype]
  return (
    <div className="client-card">
      <div className="client-top"><div><strong>{employee.name}</strong><small>{a.label} · {employee.tenure} aydır ekipte</small></div><span className="tag tag-ok">{tl(employee.salary)}/ay</span></div>
      <div className="client-actions">
        <small>Kapasite {employeeCapacity(pf, employee)}{pf.employees.length >= 2 ? ' (ortak masa)' : ''} · hata payı %{employeeErrorRate(employee, false)} · {a.blurb}</small>
        {onFire && <button type="button" className="chip chip-quiet" onClick={onFire}>İşten çıkar</button>}
      </div>
    </div>
  )
}

function SubHead({ title, back }: { title: string; back: () => void }) {
  return <header className="screen-head"><button type="button" className="back-button" onClick={back} aria-label="Geri"><BackIcon /></button><h2>{title}</h2></header>
}

function riskWeeks(pf: Portfolio): number[] {
  return weekPlan(pf).filter((row) => row.risk).map((row) => row.week)
}

function OffersView({ state, pf, dispatch, back }: { state: GameState; pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const percent = utilizationPercent(workload, capacity)
  const before = riskWeeks(pf)
  void state
  return (
    <div className="screen">
      <SubHead title="Yeni müşteri" back={back} />
      <p className="screen-note">Aynı haftaya çok teslim yığma; ödeme günlerini dağıt.</p>
      {pf.offerIds.length === 0 && <p className="empty-note">Bu ay başka teklif yok. Daha büyük müşteriler için itibarını artır (Yatırım sekmesi).</p>}
      <div className="card-list">
        {pf.offerIds.map((id) => {
          const entry = catalogEntry(id)!
          const after = utilizationPercent(workload + workloadFor(entry, entry.payrolls), capacity)
          const full = pf.clients.length >= MAX_CLIENTS[pf.level]
          const newRisk = riskWeeks({ ...pf, clients: [...pf.clients, newClient(entry)] }).filter((week) => !before.includes(week))
          return (
            <div key={id} className="offer-card">
              <div className="client-top"><div><strong>{entry.name}</strong><small>{entry.sector} · {entry.payrolls} bordro · {tl(feeFor(entry, entry.payrolls))}/ay · ödeme günü {entry.deadline}. hafta</small></div></div>
              <div className="client-actions">
                <small className={`impact impact-${loadBand(after)}`}>Doluluk %{percent} → %{after}{newRisk.length > 0 ? ` · ${newRisk[0]}. hafta sıkışır` : ''}</small>
                <button type="button" className="chip chip-solid" disabled={full} onClick={() => dispatch({ type: 'ACCEPT_OFFER', offerId: id })}>{full ? 'Liste dolu' : 'Kabul et'}</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

type Sort = 'capacity' | 'salary' | 'value'

function HireView({ state, pf, dispatch, back }: { state: GameState; pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const [sort, setSort] = useState<Sort>('value')
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const full = pf.employees.length >= MAX_EMPLOYEES
  const status = upgradeStatus(pf, state.cash)
  const sorted: Candidate[] = [...pf.candidates].sort((a, b) =>
    sort === 'capacity' ? b.capacity - a.capacity : sort === 'salary' ? a.salary - b.salary : b.capacity / b.salary - a.capacity / a.salary)

  if (pf.level < 2) {
    return (
      <div className="screen">
        <SubHead title="İşe al" back={back} />
        <div className="upgrade-card">
          <strong>Önce 2. seviye ofis</strong>
          <ul className="checklist">
            <li className={status.clientsOk ? 'is-ok' : ''}>{pf.clients.length}/{UPGRADE_MIN_CLIENTS} müşteri</li>
            <li className={status.cashOk ? 'is-ok' : ''}>{tl(Math.max(0, state.cash))} / {tl(UPGRADE_MIN_CASH)} kasa</li>
            <li className={status.onTimeOk ? 'is-ok' : ''}>Geçen ay gecikmesiz</li>
          </ul>
          <button type="button" className="chip chip-solid" disabled={!status.ready || pf.week !== 1} onClick={() => dispatch({ type: 'UPGRADE_OFFICE' })}>Taşın · {tl(MOVE_COST)}</button>
          <small>Kira {tl(RENT[1])} → {tl(RENT[2])}. Yeni ofiste çalışan masası hazırdır, Tekin Abi gelir.</small>
        </div>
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
      {full && <p className="screen-note">Koltuklar dolu: bu ofiste en fazla {MAX_EMPLOYEES} çalışan. Birini işten çıkarıp yenisini alabilirsin.</p>}
      <div className="card-list">
        {sorted.map((c) => {
          const a = ARCHETYPES[c.archetype]
          const next = capacityOf({ ...pf, employees: [...pf.employees, { ...c, tenure: 0, trainings: 0 }] })
          const after = utilizationPercent(workload, next)
          return (
            <div key={c.id} className="offer-card">
              <div className="client-top"><div><strong>{c.name}</strong><small>{a.label}</small></div><span className="tag">{tl(c.salary)}/ay</span></div>
              <div className="stat-bars">
                <label>Kapasite <b>{c.capacity}</b><span className="bar bar-small"><span style={{ width: `${(c.capacity / 48) * 100}%` }} /></span></label>
                <label>Maaş <b>{tl(c.salary)}</b><span className="bar bar-small bar-warm"><span style={{ width: `${(c.salary / 190_000) * 100}%` }} /></span></label>
              </div>
              <small className="muted">{a.blurb} Başlangıç hata payı %{employeeErrorRate({ ...c, tenure: 0, trainings: 0 }, false)}.</small>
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
