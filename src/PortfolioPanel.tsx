import { formatMoney, type GameAction, type GameState } from './game'
import { tl } from './format'
import HelpButton from './HelpButton'
import { GOAL_REWARD, type PortfolioGoal } from './events'
import { reputationDelta } from './shop'
import Tips from './Tips'
import { calendarNote, isYearEnd, monthName, yearSummary } from './calendar'
import UpgradeCard from './UpgradeCard'
import {
  LATE_DISCOUNT_PERCENT,
  capacityOf,
  catalogEntry,
  efficiencyPercent,
  errorRisk,
  riskBand,
  ERROR_PENALTY_PERCENT,
  SEATS,
  loadBand,
  utilizationPercent,
  weekPlan,
  workloadOf,
} from './portfolio'

const COACH_WEEK = [
  { id: 'coach-job', title: 'İlk işin', text: 'Müşteri kartlarında iş puanı ve ödeme günü yazar. Kapasiten haftada kaç puan iş çıkarabildiğini gösterir; iş bitince ücret kasana girer.' },
  { id: 'coach-work', title: 'Haftayı çalış', text: 'Aşağıdaki düğmeye bas: ekip o haftanın işini yapar. Ödeme gününü kaçırmamaya çalış; gecikme itibarını düşürür.' },
  { id: 'coach-offers', title: 'Yeni müşteri', text: 'Müşteriler sekmesinde bu ayın teklifleri var. Kapasiteni aşmadan yeni müşteri alırsan gelirin büyür.' },
] as const

const COACH_AFTER = [
  { id: 'coach-after', title: 'İlk teslim', text: 'Hafta bitti: teslim edilen iş para olarak kasaya girdi. Ay sonunda kira ve giderler düşülür; Finans sekmesinden bakabilirsin.' },
] as const

const TIPS = [
  { id: 'load', title: 'Doluluk çubuğu', text: 'İş yükünün ekip kapasitesine oranı. %85 altı rahat; üstünde verim ve hata payı kötüleşir.' },
  { id: 'calendar', title: 'Teslim takvimi', text: 'Her müşterinin bir ödeme günü var. Yığılan haftalara dikkat et; Müşteriler sekmesinden öncelik verebilirsin.' },
  { id: 'invest', title: 'Yatırım sekmesi', text: 'Kasan birikince ekipman, eğitim ve Happy Hour ile kapasiteni büyüt. İtibarın arttıkça büyük müşteriler teklif gönderir.' },
] as const

const riskText = { low: 'düşük', mid: 'orta', high: 'yüksek' } as const

const bandText = {
  ok: 'Rahat',
  tight: 'Dikkat: ekip dolu',
  over: 'Taşma: bazı işler gecikecek',
} as const

type Props = { state: GameState; dispatch: (action: GameAction) => void; goClients: () => void; goTeam: () => void }

/** The office screen's portfolio content: load, weekly chart, move-up card, month report. */
export default function PortfolioPanel({ state, dispatch, goClients, goTeam }: Props) {
  return state.phase === 'monthReport' ? <MonthReport state={state} /> : <Plan state={state} dispatch={dispatch} goClients={goClients} goTeam={goTeam} />
}

function Plan({ state, dispatch, goClients, goTeam }: Props) {
  const pf = state.portfolio!
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const percent = utilizationPercent(workload, capacity)
  const band = loadBand(percent)
  const firstWeek = pf.week === 1
  const plan = weekPlan(pf)
  const scale = Math.max(1, ...plan.map((row) => Math.max(row.due, row.budget)))
  const news = firstWeek ? pf.offerIds.length : 0
  const risk = errorRisk(pf)
  const negotiate = firstWeek && state.month % 12 === 1
  const canHire = firstWeek && pf.level >= 2 && pf.employees.length < SEATS[pf.level] && pf.candidates.length > 0

  return (
    <>
      <Tips tips={[...(state.month === 2 && pf.week === 1 ? COACH_WEEK : []), ...(state.month === 2 && pf.week === 2 ? COACH_AFTER : []), ...TIPS]} />
      {calendarNote(state.month) && (
        <div className="calendar-card" role="note"><strong>{monthName(state.month)}: {calendarNote(state.month)!.title}</strong><small>{calendarNote(state.month)!.text} Bu ay kapasite {calendarNote(state.month)!.capacity}.</small></div>
      )}
      <div className={`load-card load-${band}`} aria-label="Doluluk">
        <div className="load-head"><span>DOLULUK</span><strong>%{percent}</strong></div>
        <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={150} aria-valuenow={percent}><span style={{ width: `${Math.min(percent, 150) / 1.5}%` }} /><i style={{ left: `${100 / 1.5}%` }} /></div>
        <small>İş {workload} · Kapasite {capacity}{efficiencyPercent(percent) < 100 ? ` · Verim %${efficiencyPercent(percent)}` : ''} · {bandText[band]}</small>
        <div className={`risk-row risk-${riskBand(risk)}`}>
          <span>Hata riski <b>%{risk}</b> ({riskText[riskBand(risk)]}){pf.riskBoost > 0 ? ` · bu ay +${pf.riskBoost} olay etkisi` : ''}</span>
          <HelpButton title="Hata riski">
            <p>Teslim edilen her müşteri için ay sonunda küçük bir hata ihtimali vardır. Hata çıkarsa müşterinin aylık ücretinin %{ERROR_PENALTY_PERCENT}'i telafi olarak ödenir.</p>
            <p>Risk deneyimle düşer: kurucu ay geçtikçe öğrenir, çalışanlar ekipte kaldıkça. Yeni mezun en yüksek riskli, deneyimli uzman en düşüktür. Doluluk %85'i aşınca risk artar. Bazı olay seçimleri de bu ay riski yükseltir.</p>
          </HelpButton>
        </div>
      </div>

      <h3 className="section-label">TESLİM TAKVİMİ</h3>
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

      {(news > 0 || canHire || negotiate) && (
        <button type="button" className="hint-row" onClick={canHire && news === 0 && !negotiate ? goTeam : goClients}>
          <span>{[news > 0 ? `${news} yeni müşteri teklifi` : '', negotiate ? 'zam pazarlığı açık' : ''].filter(Boolean).join(' · ')}{canHire && news === 0 && !negotiate ? 'işe alım açık' : ''}</span>
          <b>{canHire && news === 0 && !negotiate ? 'Ekip ›' : 'Müşteriler ›'}</b>
        </button>
      )}

      <h3 className="section-label section-with-help">AYLIK HEDEFLER
        <HelpButton title="Aylık hedefler"><p>Her ay üç hedef gelir. Ay sonunda tutan her hedef için bonus kasaya eklenir. Hedefler deterministiktir; kayıt yükleyince değişmez.</p></HelpButton>
      </h3>
      <ul className="goal-list">
        {pf.goals.map((goal) => {
          const live = goalLive(goal, pf, state.cash, percent)
          return (
            <li key={goal.id} className={`goal goal-${live}`}>
              <span className="goal-mark" aria-hidden="true">{live === 'ok' ? '✓' : live === 'fail' ? '✗' : '○'}</span>
              <span className="goal-text">{goalText(goal)}</span>
              <b className="goal-reward">+{tl(GOAL_REWARD[goal.id])}</b>
            </li>
          )
        })}
      </ul>

      {firstWeek && <UpgradeCard state={state} dispatch={dispatch} open={firstWeek} />}
    </>
  )
}

const COACH_REPORT = [{ id: 'coach-report', title: 'İlk ay raporu', text: 'Gelir, gider ve hedef bonusları burada. “Sonraki aya geç” ile yeni aya başla; her ay yeni teklifler ve hedefler gelir.' }] as const

function MonthReport({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const report = pf.history[pf.history.length - 1]
  if (!report) return <p role="alert">Dönem raporu bulunamadı.</p>
  const percent = utilizationPercent(report.workload, report.capacity)
  const repChange = reputationDelta(report.lines, report.departed.length)
  const name = (id: string) => catalogEntry(id)?.name ?? id
  return (
    <>
      <Tips tips={state.month === 2 ? COACH_REPORT : []} />
      <h2>{report.month}. ay tamamlandı</h2>
      <p>Doluluk %{percent}. Geç kalan işte tamamlanan kısım %{LATE_DISCOUNT_PERCENT} indirimle ödenir.</p>
      <div className="report-card">
        {report.lines.length === 0 && <div><span>Gelir</span><strong>0 TL</strong></div>}
        {report.lines.map((line) => (
          <div key={line.clientId}><span>{name(line.clientId)} <small className="muted">{line.payrolls} bordro</small>{line.late && <em className="late-flag"> geç</em>}</span><strong>+ {formatMoney(line.paid)}</strong></div>
        ))}
        {report.lines.filter((line) => line.penalty > 0).map((line) => (
          <div key={`e-${line.clientId}`}><span>Hata telafisi <small className="muted">{name(line.clientId)}</small></span><strong>− {formatMoney(line.penalty)}</strong></div>
        ))}
        {report.eventNet !== 0 && <div><span>Olay etkisi</span><strong>{report.eventNet < 0 ? '− ' : '+ '}{formatMoney(Math.abs(report.eventNet))}</strong></div>}
        {report.goalBonus > 0 && <div><span>Hedef bonusu <small className="muted">{report.goals.filter((g) => g.met).length}/{report.goals.length}</small></span><strong>+ {formatMoney(report.goalBonus)}</strong></div>}
        <div><span>Kira</span><strong>− {formatMoney(report.rent)}</strong></div>
        <div><span>Kurucu gideri</span><strong>− {formatMoney(report.founder)}</strong></div>
        {report.salary > 0 && <div><span>Çalışan maaşları</span><strong>− {formatMoney(report.salary)}</strong></div>}
        {report.moveCost > 0 && <div><span>Tek seferlik gider</span><strong>− {formatMoney(report.moveCost)}</strong></div>}
        <div className="report-total"><span>Dönem sonucu</span><strong>{report.net < 0 ? '− ' : '+ '}{formatMoney(Math.abs(report.net))}</strong></div>
        <div className="report-cash"><span>Dönem sonu kasa</span><strong>{formatMoney(report.endingCash)}</strong></div>
      </div>
      {isYearEnd(report.month) && <YearEnd report={report} history={pf.history} />}
      <p className="screen-note">İtibar {repChange >= 0 ? '+' : '−'}{Math.abs(repChange)} → <b>{pf.reputation}</b></p>
      {report.goals.length > 0 && (
        <ul className="goal-list">
          {report.goals.map((goal) => (
            <li key={goal.id} className={`goal goal-${goal.met ? 'ok' : 'fail'}`}>
              <span className="goal-mark" aria-hidden="true">{goal.met ? '✓' : '✗'}</span>
              <span className="goal-text">{goalText(goal)}</span>
              <b className="goal-reward">{goal.met ? `+${tl(GOAL_REWARD[goal.id])}` : '—'}</b>
            </li>
          ))}
        </ul>
      )}
      {report.departed.length > 0 && <p className="feedback feedback-warning">{report.departed.map(name).join(', ')} üst üste iki ay gecikme yüzünden sözleşmeyi bitirdi.</p>}
    </>
  )
}

function goalText(goal: PortfolioGoal): string {
  switch (goal.id) {
    case 'ontime': return 'Tüm teslimler ödeme gününe yetişsin'
    case 'load': return 'Doluluk %85–100 arasında olsun'
    case 'cash': return `Ay sonu kasan ${tl(goal.target)} olsun`
    case 'clients': return `Ay sonunda en az ${goal.target} müşterin olsun`
    case 'noerror': return 'Hata telafisi ödemeden bitir'
  }
}

/** Live status: ok = already holding, fail = already lost, wait = decided at month close. */
function goalLive(goal: PortfolioGoal, pf: NonNullable<GameState['portfolio']>, cash: number, load: number): 'ok' | 'fail' | 'wait' {
  switch (goal.id) {
    case 'ontime': return pf.clients.some((c) => c.late) ? 'fail' : 'wait'
    case 'load': return load >= 85 && load <= 100 ? 'ok' : 'fail'
    case 'cash': return cash >= goal.target ? 'ok' : 'wait'
    case 'clients': return pf.clients.length >= goal.target ? 'ok' : 'wait'
    case 'noerror': return 'wait'
  }
}

function YearEnd({ report, history }: { report: { month: number }; history: Parameters<typeof yearSummary>[0] }) {
  const y = yearSummary(history, report.month)
  const grade = y.cleanMonths >= 11 && y.errorLines <= 2 ? 'A' : y.cleanMonths >= 9 ? 'B' : y.cleanMonths >= 6 ? 'C' : 'D'
  return (
    <div className="year-card">
      <div className="year-head"><span>YIL SONU RAPORU · {Math.ceil(report.month / 12)}. YIL</span><strong aria-label={`Not ${grade}`}>{grade}</strong></div>
      <div className="report-card">
        <div><span>Yıllık gelir</span><strong>{formatMoney(y.income)}</strong></div>
        <div><span>Yıllık gider</span><strong>− {formatMoney(y.expenses)}</strong></div>
        <div className="report-total"><span>Yıllık net</span><strong>{y.net < 0 ? '− ' : '+ '}{formatMoney(Math.abs(y.net))}</strong></div>
      </div>
      <small>
        {y.best && `En iyi ay ${monthName(y.best.month)} (${formatMoney(y.best.net)}). `}{y.worst && y.worst.month !== y.best?.month ? `En zayıf ay ${monthName(y.worst.month)}. ` : ''}
        {y.cleanMonths}/{y.months} ay gecikmesiz, {y.errorLines} hatalı teslim. Not: {grade}.
      </small>
    </div>
  )
}
