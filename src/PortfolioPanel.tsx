import { useState } from 'react'
import { formatMoney, type GameAction, type GameState } from './game'
import {
  LATE_DISCOUNT_PERCENT,
  MAX_CLIENTS,
  MOVE_COST,
  RENT,
  SPECIALIST_CAPACITY,
  SPECIALIST_SALARY,
  UPGRADE_MIN_CASH,
  UPGRADE_MIN_CLIENTS,
  capacityOf,
  catalogEntry,
  clientFee,
  clientWorkload,
  efficiencyPercent,
  feeFor,
  loadBand,
  newClient,
  upgradeStatus,
  utilizationPercent,
  weekPlan,
  workloadFor,
  workloadOf,
  type Portfolio,
} from './portfolio'

const tl = (minor: number) => formatMoney(minor).replace(/,00 TL$/, ' TL')

const bandText = {
  ok: 'Rahat',
  tight: 'Dikkat: ekip dolu',
  over: 'Taşma: bazı işler gecikecek',
} as const

type Props = { state: GameState; dispatch: (action: GameAction) => void }
type Tab = 'plan' | 'clients' | 'offers'

export default function PortfolioPanel({ state, dispatch }: Props) {
  const pf = state.portfolio!
  const [tab, setTab] = useState<Tab>('plan')
  if (state.phase === 'monthReport') return <MonthReport state={state} />

  const firstWeek = pf.week === 1
  const offerCount = firstWeek ? pf.offerIds.length : 0
  const activeTab: Tab = tab === 'offers' && !firstWeek ? 'plan' : tab

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Portföy">
        {([['plan', 'Plan'], ['clients', `Müşteriler ${pf.clients.length}`], ['offers', 'Teklifler']] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={activeTab === id} className="tab" onClick={() => setTab(id)}>
            {label}{id === 'offers' && offerCount > 0 && <b className="tab-badge">{offerCount}</b>}
          </button>
        ))}
      </div>
      {activeTab === 'plan' && <PlanTab state={state} dispatch={dispatch} />}
      {activeTab === 'clients' && <ClientsTab state={state} dispatch={dispatch} />}
      {activeTab === 'offers' && <OffersTab state={state} dispatch={dispatch} />}
    </>
  )
}

function PlanTab({ state, dispatch }: Props) {
  const pf = state.portfolio!
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const percent = utilizationPercent(workload, capacity)
  const band = loadBand(percent)
  const firstWeek = pf.week === 1
  const status = upgradeStatus(pf, state.cash)
  const plan = weekPlan(pf)

  return (
    <>
      <h2>{firstWeek ? `${state.month}. ayı planla` : `${pf.week}. hafta`}</h2>
      <p>{firstWeek ? 'Teklifleri değerlendir, sonra haftayı çalıştır.' : 'İş, ödeme gününe yakın müşteriden başlayarak sırayla yapılır. İstersen öncelik ver.'}</p>

      <div className={`load-card load-${band}`} aria-label="Doluluk">
        <div className="load-head"><span>DOLULUK</span><strong>%{percent}</strong></div>
        <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={150} aria-valuenow={percent}><span style={{ width: `${Math.min(percent, 150) / 1.5}%` }} /><i style={{ left: `${100 / 1.5}%` }} /></div>
        <small>İş yükü {workload} · Kapasite {capacity}{efficiencyPercent(percent) < 100 ? ` · Verim %${efficiencyPercent(percent)}` : ''} · {bandText[band]}</small>
      </div>

      <h3 className="section-label">HAFTALIK YÜK</h3>
      <WeekChart plan={plan} />

      {firstWeek && pf.level === 1 && (
        <div className="upgrade-card">
          <strong>2. seviye ofis</strong>
          <ul className="checklist">
            <li className={status.clientsOk ? 'is-ok' : ''}>{pf.clients.length}/{UPGRADE_MIN_CLIENTS} müşteri</li>
            <li className={status.cashOk ? 'is-ok' : ''}>{tl(Math.max(0, state.cash))} / {tl(UPGRADE_MIN_CASH)} kasa</li>
            <li className={status.onTimeOk ? 'is-ok' : ''}>Geçen ay gecikmesiz</li>
          </ul>
          <button type="button" className="chip chip-solid" disabled={!status.ready} onClick={() => dispatch({ type: 'UPGRADE_OFFICE' })}>Taşın · {tl(MOVE_COST)}</button>
          <small>Kira {tl(RENT[1])} → {tl(RENT[2])}. Çalışan alabilir, Tekin Abi gelir.</small>
        </div>
      )}

      {firstWeek && pf.level === 2 && pf.staff === 0 && (
        <div className="offer-card">
          <div className="client-top"><div><strong>Operasyon uzmanı</strong><small>Kendi masası hazır · +{SPECIALIST_CAPACITY} kapasite · {tl(SPECIALIST_SALARY)}/ay maaş</small></div></div>
          <div className="client-actions"><small>Kapasite {capacity} → {capacity + SPECIALIST_CAPACITY}</small><button type="button" className="chip chip-solid" onClick={() => dispatch({ type: 'HIRE_SPECIALIST' })}>İşe al</button></div>
        </div>
      )}
    </>
  )
}

function WeekChart({ plan }: { plan: ReturnType<typeof weekPlan> }) {
  const scale = Math.max(1, ...plan.map((row) => Math.max(row.due, row.budget)))
  return (
    <div className="week-chart" role="list" aria-label="Haftalık teslim yükü">
      {plan.map((row) => (
        <div key={row.week} role="listitem" className={`week-row${row.risk ? ' is-risk' : ''}`}>
          <span className="week-name">{row.week}. hafta</span>
          <div className="week-track">
            <span className="week-due" style={{ width: `${(row.due / scale) * 100}%` }} />
            <i className="week-cap" style={{ left: `${(row.budget / scale) * 100}%` }} />
          </div>
          <small>{row.due > 0 ? `${row.due} puan teslim` : 'teslim yok'} · kap. {row.budget}{row.risk ? ' · sıkışık' : ''}</small>
        </div>
      ))}
    </div>
  )
}

function ClientsTab({ state, dispatch }: Props) {
  const pf = state.portfolio!
  const firstWeek = pf.week === 1
  return (
    <>
      <h2>Müşterilerim</h2>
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
                  {!client.settled && <button type="button" className="chip" aria-pressed={isPriority} onClick={() => dispatch({ type: 'SET_PRIORITY', clientId: isPriority ? null : client.id })}>{isPriority ? '★ Öncelikli' : '☆ Öncelik'}</button>}
                  {firstWeek && <button type="button" className="chip chip-quiet" onClick={() => dispatch({ type: 'DROP_CLIENT', clientId: client.id })}>Bitir</button>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function riskWeeks(pf: Portfolio): number[] {
  return weekPlan(pf).filter((row) => row.risk).map((row) => row.week)
}

function OffersTab({ state, dispatch }: Props) {
  const pf = state.portfolio!
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const percent = utilizationPercent(workload, capacity)
  const before = riskWeeks(pf)
  if (pf.week !== 1) return <><h2>Teklifler</h2><p>Yeni teklifler ayın ilk haftasında gelir ve kabul edilir.</p></>
  return (
    <>
      <h2>Yeni teklifler</h2>
      <p>Aynı haftaya çok teslim yığma; ödeme günlerini dağıt.</p>
      {pf.offerIds.length === 0 && <p className="empty-note">Bu ay başka teklif yok.</p>}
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
    </>
  )
}

function MonthReport({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const report = pf.history[pf.history.length - 1]
  if (!report) return <p role="alert">Dönem raporu bulunamadı.</p>
  const percent = utilizationPercent(report.workload, report.capacity)
  const name = (id: string) => catalogEntry(id)?.name ?? id
  return (
    <>
      <h2>{report.month}. ay tamamlandı</h2>
      <p>Doluluk %{percent}. Ödeme gününe yetişen iş tam ücret verir; geç kalan işte tamamlanan kısım %{LATE_DISCOUNT_PERCENT} indirimle ödenir.</p>
      <div className="report-card">
        {report.lines.length === 0 && <div><span>Gelir</span><strong>0 TL</strong></div>}
        {report.lines.map((line) => (
          <div key={line.clientId}><span>{name(line.clientId)} <small className="muted">{line.payrolls} bordro</small>{line.late && <em className="late-flag"> geç</em>}</span><strong>+ {formatMoney(line.paid)}</strong></div>
        ))}
        <div><span>Kira</span><strong>− {formatMoney(report.rent)}</strong></div>
        <div><span>Kurucu gideri</span><strong>− {formatMoney(report.founder)}</strong></div>
        {report.salary > 0 && <div><span>Uzman maaşı</span><strong>− {formatMoney(report.salary)}</strong></div>}
        {report.moveCost > 0 && <div><span>Taşınma bedeli</span><strong>− {formatMoney(report.moveCost)}</strong></div>}
        <div className="report-total"><span>Dönem sonucu</span><strong>{report.net < 0 ? '− ' : '+ '}{formatMoney(Math.abs(report.net))}</strong></div>
        <div className="report-cash"><span>Dönem sonu kasa</span><strong>{formatMoney(report.endingCash)}</strong></div>
      </div>
      {report.departed.length > 0 && <p className="feedback feedback-warning">{report.departed.map(name).join(', ')} üst üste iki ay gecikme yüzünden sözleşmeyi bitirdi.</p>}
    </>
  )
}
