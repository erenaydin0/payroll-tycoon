import {
  FOUNDER_MONTHLY_EXPENSE,
  MONTHLY_RENT,
  formatMoney,
  type GameAction,
  type GameState,
} from './game'
import {
  LATE_DISCOUNT_PERCENT,
  MAX_ACTIVE_CLIENTS,
  SPECIALIST_CAPACITY,
  SPECIALIST_SALARY,
  WEEKS_PER_MONTH,
  capacityOf,
  efficiencyPercent,
  catalogEntry,
  loadBand,
  utilizationPercent,
  workloadOf,
} from './portfolio'

const tl = (minor: number) => formatMoney(minor).replace(/,00 TL$/, ' TL')

const bandText = {
  ok: 'Rahat',
  tight: 'Dikkat: ekip dolu',
  over: 'Taşma: bazı işler gecikecek',
} as const

type Props = { state: GameState; dispatch: (action: GameAction) => void }

export default function PortfolioPanel({ state, dispatch }: Props) {
  const pf = state.portfolio!
  if (state.phase === 'monthReport') return <MonthReport state={state} />

  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const percent = utilizationPercent(workload, capacity)
  const band = loadBand(percent)
  const firstWeek = pf.week === 1
  const spill = Math.max(0, workload - Math.floor((capacity * efficiencyPercent(percent)) / 100))

  return (
    <>
      <h2>{firstWeek ? `${state.month}. ayı planla` : `${pf.week}. hafta`}</h2>
      <p>{firstWeek ? 'Teklifleri değerlendir, sonra haftayı çalıştır.' : 'Önceliği seç ve haftayı çalıştır. Her hafta kapasitenin dörtte biri harcanır.'}</p>

      <div className={`load-card load-${band}`} aria-label="Doluluk">
        <div className="load-head"><span>DOLULUK</span><strong>%{percent}</strong></div>
        <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={150} aria-valuenow={percent}><span style={{ width: `${Math.min(percent, 150) / 1.5}%` }} /><i style={{ left: `${100 / 1.5}%` }} /></div>
        <small>İş yükü {workload} · Kapasite {capacity}{efficiencyPercent(percent) < 100 ? ` · Verim %${efficiencyPercent(percent)}` : ''} · {bandText[band]}{spill > 0 ? ` (taşan iş geç kalır)` : ''}</small>
      </div>

      <h3 className="section-label">MÜŞTERİLERİM</h3>
      {pf.clients.length === 0 && <p className="empty-note">Aktif müşterin yok. Gelir olmadan giderler kasayı eritir.</p>}
      <div className="card-list">
        {pf.clients.map((client) => {
          const entry = catalogEntry(client.id)!
          const done = entry.workload - client.remaining
          const isPriority = pf.priorityId === client.id
          return (
            <div key={client.id} className={`client-card${isPriority ? ' is-priority' : ''}`}>
              <div className="client-top">
                <div><strong>{entry.name}</strong><small>{entry.sector} · {tl(entry.fee)}/ay</small></div>
                {client.lateStreak > 0 && <span className="tag tag-warn">Geçen ay gecikti</span>}
              </div>
              <div className="bar bar-small" role="progressbar" aria-label={`${entry.name} ilerleme`} aria-valuemin={0} aria-valuemax={entry.workload} aria-valuenow={done}><span style={{ width: `${(done / entry.workload) * 100}%` }} /></div>
              <div className="client-actions">
                <small>{client.remaining === 0 ? 'Teslime hazır' : `Kalan ${client.remaining}/${entry.workload} puan`}</small>
                <div>
                  <button type="button" className="chip" aria-pressed={isPriority} onClick={() => dispatch({ type: 'SET_PRIORITY', clientId: isPriority ? null : client.id })}>{isPriority ? '★ Öncelikli' : '☆ Öncelik'}</button>
                  {firstWeek && <button type="button" className="chip chip-quiet" onClick={() => dispatch({ type: 'DROP_CLIENT', clientId: client.id })}>Bitir</button>}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {firstWeek && pf.offerIds.length > 0 && <>
        <h3 className="section-label">YENİ TEKLİFLER</h3>
        <div className="card-list">
          {pf.offerIds.map((id) => {
            const entry = catalogEntry(id)!
            const after = utilizationPercent(workload + entry.workload, capacity)
            const full = pf.clients.length >= MAX_ACTIVE_CLIENTS
            return (
              <div key={id} className="offer-card">
                <div className="client-top"><div><strong>{entry.name}</strong><small>{entry.sector} · {tl(entry.fee)}/ay · iş yükü {entry.workload}</small></div></div>
                <div className="client-actions">
                  <small className={`impact impact-${loadBand(after)}`}>Doluluk %{percent} → %{after}</small>
                  <button type="button" className="chip chip-solid" disabled={full} onClick={() => dispatch({ type: 'ACCEPT_OFFER', offerId: id })}>{full ? 'Liste dolu' : 'Kabul et'}</button>
                </div>
              </div>
            )
          })}
        </div>
      </>}

      {firstWeek && pf.staff === 0 && <>
        <h3 className="section-label">EKİP</h3>
        <div className="offer-card">
          <div className="client-top"><div><strong>Operasyon uzmanı</strong><small>+{SPECIALIST_CAPACITY} kapasite · {tl(SPECIALIST_SALARY)}/ay maaş</small></div></div>
          <div className="client-actions"><small>Kapasite {capacity} → {capacity + SPECIALIST_CAPACITY}</small><button type="button" className="chip chip-solid" onClick={() => dispatch({ type: 'HIRE_SPECIALIST' })}>İşe al</button></div>
        </div>
      </>}
    </>
  )
}

function MonthReport({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const report = pf.history[pf.history.length - 1]
  if (!report) return <p role="alert">Dönem raporu bulunamadı.</p>
  const salary = report.expenses - MONTHLY_RENT - FOUNDER_MONTHLY_EXPENSE
  const percent = utilizationPercent(report.workload, report.capacity)
  const name = (id: string) => catalogEntry(id)?.name ?? id
  return (
    <>
      <h2>{report.month}. ay tamamlandı</h2>
      <p>Doluluk %{percent}. Zamanında bitenler tam ücret verir. Geciken işte yalnızca tamamlanan kısım, %{LATE_DISCOUNT_PERCENT} indirimle faturalanır.</p>
      <div className="report-card">
        {report.lines.length === 0 && <div><span>Gelir</span><strong>0 TL</strong></div>}
        {report.lines.map((line) => (
          <div key={line.clientId}><span>{name(line.clientId)}{line.late && <em className="late-flag"> %{Math.round((line.done / (catalogEntry(line.clientId)?.workload ?? 1)) * 100)} bitti</em>}</span><strong>+ {formatMoney(line.paid)}</strong></div>
        ))}
        <div><span>Kira</span><strong>− {formatMoney(MONTHLY_RENT)}</strong></div>
        <div><span>Kurucu gideri</span><strong>− {formatMoney(FOUNDER_MONTHLY_EXPENSE)}</strong></div>
        {salary > 0 && <div><span>Uzman maaşı</span><strong>− {formatMoney(salary)}</strong></div>}
        <div className="report-total"><span>Dönem sonucu</span><strong>{report.net < 0 ? '− ' : '+ '}{formatMoney(Math.abs(report.net))}</strong></div>
        <div className="report-cash"><span>Dönem sonu kasa</span><strong>{formatMoney(report.endingCash)}</strong></div>
      </div>
      {report.departed.length > 0 && <p className="feedback feedback-warning">{report.departed.map(name).join(', ')} üst üste iki ay gecikme yüzünden sözleşmeyi bitirdi.</p>}
      <small className="week-note">{WEEKS_PER_MONTH} hafta tamamlandı.</small>
    </>
  )
}
