import { formatMoney, type GameAction, type GameState } from './game'
import { signedTl, tl } from './format'
import './screens/finance.css'
import './monthClose.css'
import { useEffect, useState } from 'react'
import { sfx } from './sound'
import HelpButton from './HelpButton'
import { GOAL_REWARD, type PortfolioGoal } from './events'
import { reputationDelta } from './shop'
import { calendarNote, isYearEnd, monthName, yearSummary } from './calendar'
import UpgradeCard from './UpgradeCard'
import { CITIES, branchResult } from './branch'
import {
  LATE_DISCOUNT_PERCENT,
  capacityOf,
  catalogEntry,
  efficiencyPercent,
  errorRisk,
  riskBand,
  ERROR_PENALTY_PERCENT,
  loadBand,
  utilizationPercent,
  weekPlan,
  workloadOf,
} from './portfolio'

export const riskText = { low: 'düşük', mid: 'orta', high: 'yüksek' } as const

const bandText = {
  ok: 'Rahat',
  tight: 'Dikkat: ekip dolu',
  over: 'Taşma: bazı işler gecikecek',
} as const

/** Headline numbers for the home screen chips. */
export function loadSummary(state: GameState) {
  const pf = state.portfolio!
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const percent = utilizationPercent(workload, capacity)
  const risk = errorRisk(pf)
  return { capacity, workload, percent, band: loadBand(percent), risk, riskBand: riskBand(risk) }
}

/** Everything the home screen keeps out of sight: load, risk, delivery calendar, calendar note and the move-up card. */
export function PlanDetails({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio!
  const { capacity, workload, percent, band, risk } = loadSummary(state)
  const plan = weekPlan(pf)
  const scale = Math.max(1, ...plan.map((row) => Math.max(row.due, row.budget)))
  const firstWeek = pf.week === 1
  return (
    <>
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
            <p>Risk deneyimle düşer: kurucu ay geçtikçe öğrenir, çalışanlar ekipte kaldıkça. Yeni mezun en yüksek riskli, deneyimli uzman en düşüktür. Doluluk %85'i aşınca risk artar. Moral ve çalışan özellikleri de riski değiştirir. Bazı olay seçimleri bu ay riski yükseltir.</p>
          </HelpButton>
        </div>
      </div>

      <h3 className="section-label">TESLİM TAKVİMİ</h3>
      <div className="week-chart" role="list" aria-label="Haftalık teslim yükü">
        {plan.map((row) => {
          const assigned = row.deliveries.filter((delivery) => delivery.points > 0 || delivery.late)
          return <div key={row.week} role="listitem" className={`week-row${row.risk ? ' is-risk' : ''}`}>
            <span className="week-name">{row.week}. hafta</span>
            <div className="week-track">
              <span className="week-due" style={{ width: `${(row.due / scale) * 100}%` }} />
              <i className="week-cap" style={{ left: `${(row.budget / scale) * 100}%` }} />
            </div>
            <small>{row.due > 0 ? `${row.due} puan teslim` : 'teslim yok'} · kap. {row.budget}{row.risk ? ' · sıkışık' : ''}</small>
            {assigned.length > 0 && <small className="week-names">{assigned.map((delivery) => `${catalogEntry(delivery.clientId)?.name ?? delivery.clientId} ${delivery.points}p${delivery.completed ? ' · teslim' : delivery.late ? ' · gecikme' : ''}`).join(' · ')}</small>}
          </div>
        })}
      </div>

      {firstWeek && <UpgradeCard state={state} dispatch={dispatch} open={firstWeek} />}
    </>
  )
}

/** Live status of the month's goals, as shown in the goals sheet. */
export function GoalsList({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const { percent } = loadSummary(state)
  return (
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
  )
}

/** How many goals already hold (for the floating button). */
export function goalsHolding(state: GameState): { holding: number; total: number } {
  const pf = state.portfolio!
  const { percent } = loadSummary(state)
  return { holding: pf.goals.filter((goal) => goalLive(goal, pf, state.cash, percent) === 'ok').length, total: pf.goals.length }
}

function MonthDiff({ now, prev, upIsGood }: { now: number; prev: number; upIsGood: boolean }) {
  const d = now - prev
  if (d === 0) return null
  const good = (d > 0) === upIsGood
  return <span className={`month-diff ${good ? 'good' : 'bad'}`}>{d > 0 ? '▲' : '▼'} {tl(Math.abs(d))}</span>
}

export function MonthReport({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const report = pf.history[pf.history.length - 1]
  if (!report) return <p role="alert">Dönem raporu bulunamadı.</p>
  const prev = pf.history.length > 1 ? pf.history[pf.history.length - 2] : undefined
  const percent = utilizationPercent(report.workload, report.capacity)
  const repChange = reputationDelta(report.lines, report.departed.length)
  const name = (id: string) => catalogEntry(id)?.name ?? id
  return (
    <>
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
        {report.eventNet !== 0 && <div><span>{pf.dev.started || pf.branch ? 'Olay, lisans ve şube' : 'Olay etkisi'}</span><strong>{report.eventNet < 0 ? '− ' : '+ '}{formatMoney(Math.abs(report.eventNet))}</strong></div>}
        {report.goalBonus > 0 && <div><span>Hedef bonusu <small className="muted">{report.goals.filter((g) => g.met).length}/{report.goals.length}</small></span><strong>+ {formatMoney(report.goalBonus)}</strong></div>}
        <div><span>Kira</span><strong>− {formatMoney(report.rent)}</strong></div>
        <div><span>Kurucu gideri</span><strong>− {formatMoney(report.founder)}</strong></div>
        {report.salary > 0 && <div><span>Çalışan maaşları</span><strong>− {formatMoney(report.salary)}</strong></div>}
        {report.moveCost > 0 && <div><span>Tek seferlik gider</span><strong>− {formatMoney(report.moveCost)}</strong></div>}
        <div className="report-total"><span>Dönem sonucu</span><strong>{report.net < 0 ? '− ' : '+ '}{formatMoney(Math.abs(report.net))}</strong></div>
        <div className="report-cash"><span>Dönem sonu kasa</span><strong>{formatMoney(report.endingCash)}</strong></div>
      </div>
      {prev && (
        <div className="report-card">
          <div><span>Gelir (önceki aya göre)</span><strong>{tl(report.income)}<MonthDiff now={report.income} prev={prev.income} upIsGood /></strong></div>
          <div><span>Gider</span><strong>{tl(report.expenses)}<MonthDiff now={report.expenses} prev={prev.expenses} upIsGood={false} /></strong></div>
          <div><span>Net</span><strong>{signedTl(report.net)}<MonthDiff now={report.net} prev={prev.net} upIsGood /></strong></div>
        </div>
      )}
      {pf.branch && <p className="screen-note">{CITIES[pf.branch.city].label} şubesi: {branchResult(pf.branch, report.month).net < 0 ? '−' : '+'} {formatMoney(Math.abs(branchResult(pf.branch, report.month).net))} (yukarıdaki satıra dahil).</p>}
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

export function goalText(goal: PortfolioGoal): string {
  switch (goal.id) {
    case 'ontime': return 'Tüm teslimler ödeme gününe yetişsin'
    case 'load': return 'Doluluk %85–100 arasında olsun'
    case 'cash': return `Ay sonu kasan ${tl(goal.target)} olsun`
    case 'clients': return `Ay sonunda en az ${goal.target} müşterin olsun`
    case 'noerror': return 'Hata telafisi ödemeden bitir'
  }
}

/** Live status: ok = already holding, fail = already lost, wait = decided at month close. */
export function goalLive(goal: PortfolioGoal, pf: NonNullable<GameState['portfolio']>, cash: number, load: number): 'ok' | 'fail' | 'wait' {
  switch (goal.id) {
    case 'ontime': return pf.clients.some((c) => c.late) ? 'fail' : 'wait'
    case 'load': return load >= 85 && load <= 100 ? 'ok' : 'fail'
    case 'cash': return cash + pf.collected + pf.eventNet >= goal.target ? 'ok' : 'wait'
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

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts a number toward its target (instant under reduced motion). */
function useCountUp(target: number, ms = 450): number {
  const [value, setValue] = useState(() => (reducedMotion() ? target : 0))
  useEffect(() => {
    if (reducedMotion()) { setValue(target); return }
    let raf = 0
    let from = 0
    let start = 0
    setValue((current) => { from = current; return current })
    const step = (now: number) => {
      if (!start) start = now
      const t = Math.min(1, (now - start) / ms)
      setValue(Math.round(from + (target - from) * t))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return value
}

const BURST = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2
  const far = 50 + (i % 3) * 22
  return { x: Math.round(Math.cos(angle) * far), y: Math.round(Math.sin(angle) * far - 10), d: `${(i % 4) * 60}ms`, c: ['#d9a521', '#2f6b46', '#9d4139', '#3c7e8f'][i % 4] }
})

/** Month grade: 1 star base, +1 when nobody was late, +1 when there were no error penalties. */
export function monthStars(lines: readonly { late: boolean; penalty: number }[]): 1 | 2 | 3 {
  return (1 + (lines.some((l) => l.late) ? 0 : 1) + (lines.some((l) => l.penalty > 0) ? 0 : 1)) as 1 | 2 | 3
}

/** Full-screen "month closed" celebration body: payments one by one, a running total, stars, goals, collapsible details. */
export function MonthClose({ state, onNext, onClose }: { state: GameState; onNext: () => void; onClose: () => void }) {
  const pf = state.portfolio!
  const report = pf.history[pf.history.length - 1]
  const lines = report?.lines ?? []
  const [shown, setShown] = useState(() => (reducedMotion() ? lines.length : 0))
  useEffect(() => {
    if (shown >= lines.length) return
    const timer = window.setTimeout(() => setShown((n) => n + 1), 150)
    return () => window.clearTimeout(timer)
  }, [shown, lines.length])
  const done = shown >= lines.length
  // A tick for every collected line, then the till (or a groan) and a fanfare for goals met.
  useEffect(() => { if (shown > 0 && !done) sfx('tick') }, [shown, done])
  useEffect(() => {
    if (!done || !report) return
    sfx(report.net < 0 ? 'bad' : 'cash')
    if (!report.goals.some((g) => g.met)) return
    const timer = window.setTimeout(() => sfx('goal'), 450)
    return () => window.clearTimeout(timer)
  }, [done, report])
  const running = lines.slice(0, shown).reduce((sum, l) => sum + l.paid, 0)
  const shownValue = useCountUp(done ? (report?.net ?? 0) : running)
  if (!report) return <p role="alert">Dönem raporu bulunamadı.</p>
  const stars = monthStars(lines)
  const label = stars === 3 ? 'Kusursuz ay' : stars === 2 ? 'İyi ay' : 'Zor ay'
  const met = report.goals.filter((g) => g.met)
  const name = (id: string) => catalogEntry(id)?.name ?? id
  return (
    <div className="mc">
      <div className="mc-hero">
        <span className={`mc-net${done ? (report.net < 0 ? ' is-neg' : ' is-pos') : ''}`} role="status" aria-live="off">{done ? signedTl(shownValue) : `+ ${tl(shownValue)}`}</span>
        <span className="mc-sub">{done ? 'Ay sonu net sonuç' : 'Tahsilat'} · kasa {tl(report.endingCash)}</span>
      </div>
      {done && (
        <>
          <div className={`mc-stars is-in`} role="img" aria-label={`${stars} yıldız: ${label}`}>
            {[1, 2, 3].map((n) => <span key={n} className={n <= stars ? '' : 'off'} aria-hidden="true">{n <= stars ? '★' : '☆'}</span>)}
          </div>
          <div className="mc-grade">{label}</div>
          {report.goals.length > 0 && (
            <div className="mc-goals">
              {met.length > 0 && <div className="mc-burst" aria-hidden="true">{BURST.map((b, i) => <i key={i} style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--d': b.d, '--c': b.c } as React.CSSProperties} />)}</div>}
              <h3 className="section-label">HEDEFLER · {met.length}/{report.goals.length}</h3>
              <ul className="goal-list">
                {report.goals.map((goal) => (
                  <li key={goal.id} className={`goal goal-${goal.met ? 'ok' : 'fail'}`}>
                    <span className="goal-mark" aria-hidden="true">{goal.met ? '✓' : '✗'}</span>
                    <span className="goal-text">{goalText(goal)}</span>
                    <b className="goal-reward">{goal.met ? `+${tl(GOAL_REWARD[goal.id])}` : '—'}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      <h3 className="section-label">TAHSİLAT</h3>
      <ul className="mc-rows" aria-label="Müşteri ödemeleri">
        {lines.slice(0, shown).map((line) => (
          <li key={line.clientId} className="mc-row">
            <span>{name(line.clientId)}</span>
            {line.late && <em className="mc-tag is-late">gecikti</em>}
            {line.penalty > 0 && <em className="mc-tag">hata</em>}
            <b>+ {tl(line.paid)}</b>
          </li>
        ))}
      </ul>
      <details className="mc-details">
        <summary>Ayrıntılar</summary>
        <MonthReport state={state} />
      </details>
      <div className="mc-actions">
        <button type="button" className="primary-button" onClick={onNext}>Sonraki aya geç</button>
        <button type="button" className="link-button" onClick={onClose}>Kapat</button>
      </div>
    </div>
  )
}
