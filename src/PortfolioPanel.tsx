import { ImpactLabel } from './ImpactLabels'
import { activePrepayment } from './portfolio/prepayment'
import { anniversaryHeadline } from './calendar'
import { canDecide, type GameAction, type GameState } from './game'
import { countText, goalTl, sbText, percentOf, signedTl, tl } from './format'
import { officeLoad } from './loadView'
import './screens/finance.css'
import './monthClose.css'
import { useEffect, useState } from 'react'
import { sfx } from './sound'
import HelpButton from './HelpButton'
import { goalReward, type PortfolioGoal } from './events'
import { reputationDelta } from './shop'
import { calendarNote, calendarRisk, FILING_CAPACITY_PERCENT, FILING_WEEK, isYearEnd, monthName, riskyMonthNames, yearSummary } from './calendar'
import { BUSY_LOAD_PERCENT } from './portfolio'
import UpgradeCard from './UpgradeCard'
import SectorIcon from './SectorIcon'
import { CITIES, branchResult } from './branch'
import { CORPORATE_TAX_PERCENT, minimumWage } from './economy'
import { isJanuary, priceIndex, risePercent, yearOf } from './inflation'
import { policyRate } from './bank'
import IncentiveLines from './screens/IncentiveLines'
import { SPENDING_LINES as SPENDING_LINE_LABELS } from './game/spendingLines'
import { CREDIT_LINE_LABELS, creditExpenseRows, rentFree } from './game/creditLines'
import {
  LATE_DISCOUNT_PERCENT,
  OFFICE_NAMES,
  capacityOutlook,
  catalogEntry,
  efficiencyPercent,
  errorRisk,
  riskBand,
  ERROR_PENALTY_PERCENT,
  loadBand,
  weekPlan,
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
  // Same figures as the office's "Bu ay" card: open work and the capacity still to come this month.
  const { capacityLeft: capacity, workLeft: workload } = capacityOutlook(pf)
  const percent = officeLoad(pf)
  const risk = errorRisk(pf)
  return { capacity, workload, percent, band: loadBand(percent), risk, riskBand: riskBand(risk) }
}

/** Everything the home screen keeps out of sight: load, risk, delivery calendar, calendar note and the move-up card. */
export function PlanDetails({ state, dispatch, onCalendar }: { state: GameState; dispatch: (action: GameAction) => void; onCalendar?: () => void }) {
  const pf = state.portfolio!
  const { capacity, workload, percent, band, risk } = loadSummary(state)
  const plan = weekPlan(pf)
  const scale = Math.max(1, ...plan.map((row) => Math.max(row.due, row.budget)))
  return (
    <>
      {calendarNote(state.month) && (
        <div className="calendar-card" role="note"><strong>{monthName(state.month)}: {calendarNote(state.month)!.title}</strong><small>{calendarNote(state.month)!.text} Bu ay kapasite −%{Math.abs(calendarNote(state.month)!.capacityPercent)}, hata riski +{calendarNote(state.month)!.risk}.</small>{onCalendar && <button type="button" className="chip" onClick={onCalendar}>Takvim ayrıntıları ›</button>}</div>
      )}
      <div className={`load-card load-${band}`} aria-label="Doluluk">
        <div className="load-head"><span>DOLULUK</span><strong>%{percent}</strong></div>
        <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={150} aria-valuenow={percent}><span style={{ width: `${Math.min(percent, 150) / 1.5}%` }} /><i style={{ left: `${100 / 1.5}%` }} /></div>
        <small>İş {sbText(workload)} · Kapasite {sbText(capacity)}{efficiencyPercent(percent) < 100 ? ` · Verim %${efficiencyPercent(percent)}` : ''} · {bandText[band]}</small>
        <div className={`risk-row risk-${riskBand(risk)}`}>
          <span>Hata riski <b>%{risk}</b> ({riskText[riskBand(risk)]}){calendarRisk(state.month) > 0 ? ` · +${calendarRisk(state.month)} takvim` : ''}{pf.riskBoost > calendarRisk(state.month) ? ` · +${pf.riskBoost - calendarRisk(state.month)} olay etkisi` : ''}</span>
          <HelpButton title="Hata riski">
            <p>Teslim edilen her müşteri için ay sonunda küçük bir hata ihtimali vardır. Hata çıkarsa müşterinin aylık ücretinin {percentOf(ERROR_PENALTY_PERCENT)} telafi olarak ödenir.</p>
            <p>Risk deneyimle düşer: kurucu ay geçtikçe öğrenir, çalışanlar ekipte kaldıkça. Yeni mezun en yüksek riskli, deneyimli uzman en düşüktür. Doluluk {percentOf(BUSY_LOAD_PERCENT)} aşınca risk artar. Moral ve çalışan özellikleri de riski değiştirir. Bazı olay seçimleri ve {riskyMonthNames()} gibi yoğun takvim ayları bu ay riski yükseltir.</p>
          </HelpButton>
        </div>
      </div>

      <h3 className="section-label">TESLİM TAKVİMİ</h3>
      <p className="screen-note">Oyun hazırlığı teslim tarihine ve haftalık kapasiteye göre planlar.</p>
      <div className="week-chart" role="list" aria-label="Haftalık teslim yükü">
        {plan.map((row) => {
          const assigned = row.deliveries.filter((delivery) => delivery.points > 0 || delivery.late)
          const busy = row.risk || (row.due > 0 && row.due >= row.budget * 0.85)
          return <div key={row.week} role="listitem" className={`week-row${row.risk ? ' is-risk' : ''}`}>
            <span className="week-name">{row.week}. hafta</span>
            <div className="week-track">
              <span className="week-due" style={{ width: `${(row.due / scale) * 100}%` }} />
              <i className="week-cap" style={{ left: `${(row.budget / scale) * 100}%` }} />
            </div>
            <small>{row.due > 0 ? `${sbText(row.due)} teslim` : 'teslim yok'} · kap. {sbText(row.budget)}{row.week === FILING_WEEK && ` · Muhtasar / SGK (−%${100 - FILING_CAPACITY_PERCENT} kapasite)`}</small>
            {(busy || assigned.length > 0) && <div className="week-names decision-inline">
              {busy && <ImpactLabel kind="schedule" tone="caution" text={row.risk ? 'Gecikme riski' : 'Yoğun hafta'} />}
              {assigned.map((delivery) => {
                const name = catalogEntry(delivery.clientId)?.name ?? delivery.clientId
                const recordedLate = pf.clients.some((client) => client.id === delivery.clientId && client.late)
                return <ImpactLabel key={delivery.clientId} kind={recordedLate ? 'risk' : 'schedule'} tone={recordedLate ? 'loss' : delivery.late || delivery.alreadyLate ? 'caution' : 'neutral'}
                  text={`${name} ${sbText(delivery.points)}${recordedLate ? ' · gecikti' : delivery.late || delivery.alreadyLate ? ' · gecikme riski' : delivery.completed ? ' · teslim bekleniyor' : ''}`} />
              })}
            </div>}

          </div>
        })}
      </div>

      <UpgradeCard state={state} dispatch={dispatch} open={canDecide(state)} />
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
            <GoalMark state={live === 'ok' ? 'ok' : live === 'fail' ? 'fail' : 'open'} />
            <span className="goal-text">{goalText(goal)}</span>
            <b className="goal-reward">+{tl(goalReward(goal))}</b>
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

/** The rest of the month under the payments: costs, the result against last month, reputation and year-end notes. */
/** The month's result from running the office: the net before one-off spending (gear, moves, courses), which is an investment, not a loss. */
function operating(report: { net: number; moveCost: number }): number {
  return report.net + report.moveCost
}

function MonthCosts({ state }: { state: GameState }) {
  const pf = state.portfolio!
  const report = pf.history[pf.history.length - 1]
  const headline = anniversaryHeadline(report.month)
  const prev = pf.history.length > 1 ? pf.history[pf.history.length - 2] : undefined
  const repChange = reputationDelta(report.lines, report.departed.length)
  const name = (id: string) => catalogEntry(id)?.name ?? id
  const penalty = report.lines.reduce((sum, line) => sum + line.penalty, 0)
  const costs = [
    report.insurance?.premium ? { label: 'Poliçe primi', note: '', value: -report.insurance.premium } : null,
    report.insurance?.fine ? { label: 'SGK / vergi idari cezası', note: '', value: -report.insurance.fine } : null,
    report.insurance?.covered ? { label: 'Sigorta ödemesi', note: '', value: report.insurance.covered } : null,
    penalty > 0 ? { label: 'Hata telafisi', note: report.lines.filter((l) => l.penalty > 0).map((l) => name(l.clientId)).join(', '), value: -penalty } : null,
    report.eventNet !== 0 ? { label: pf.dev.started || pf.branch ? 'Olay, lisans ve şube' : 'Olay etkisi', note: '', value: report.eventNet } : null,
    report.goalBonus > 0 ? { label: 'Hedef bonusu', note: '', value: report.goalBonus } : null,
    report.interest > 0 ? { label: 'Mevduat faizi', note: `yıllık %${policyRate(pf.seed, yearOf(report.month))}`, value: report.interest } : null,
    rentFree(report.upkeep ?? 0) ? { label: CREDIT_LINE_LABELS.noRent, note: '', value: 0 } : { label: 'Kira', note: '', value: -report.rent },
    { label: 'Kurucu gideri', note: '', value: -report.founder },
    { label: 'Maaşlar (brüt)', note: '', value: -report.salary },
    { label: 'SGK işveren payı', note: '', value: -report.sgk },
    { label: 'Lisanslar', note: '', value: -report.licences },
    report.devMaintenance ? { label: 'Program bakımı', note: '', value: -report.devMaintenance } : null,
    report.repair ? { label: 'Dizüstü tamiri', note: report.repairs?.join(', ') ?? '', value: -report.repair } : null,
    report.benefits ? { label: SPENDING_LINE_LABELS.benefits, note: '', value: -report.benefits } : null,
    report.marketing ? { label: SPENDING_LINE_LABELS.marketing, note: '', value: -report.marketing } : null,
    ...creditExpenseRows({ kmh: report.credit?.kmh ?? 0, late: report.credit?.late ?? 0, interest: report.credit?.interest ?? 0, upkeep: report.upkeep ?? 0 }),
  ].filter((row): row is { label: string; note: string; value: number } => row !== null)
  // The tax is taken from the profit, so it closes the list; incentives are income-side support and sit above it.
  const taxRow = report.tax > 0 ? { label: 'Kurumlar vergisi', note: `kârın %${CORPORATE_TAX_PERCENT}'si`, value: -report.tax } : null
  const diff = prev ? operating(report) - operating(prev) : 0
  // January: wages, rents and prices stepped up with last year's inflation.
  const wageRise = isJanuary(report.month) ? { from: minimumWage(priceIndex(pf.seed, report.month - 1)), to: minimumWage(priceIndex(pf.seed, report.month)) } : null
  return (
    <>
      <h3 className="section-label">GİDER VE DİĞERLERİ</h3>
      <ul className="mc-rows mc-costs">
        {costs.map((row) => (
          <li key={row.label} className="mc-row">
            <span>{row.label}{row.note && <small> · {row.note}</small>}</span>
            <b className={row.value < 0 ? 'is-neg' : ''}>{row.value === 0 ? tl(0) : signedTl(row.value)}</b>
          </li>
        ))}
        <IncentiveLines lines={report.incentives} variant="month" />
        {taxRow && <li className="mc-row">
          <span>{taxRow.label}<small> · {taxRow.note}</small></span>
          <b className="is-neg">{signedTl(taxRow.value)}</b>
        </li>}
        <li className="mc-row mc-total">
          <span>İşletme sonucu{prev && diff !== 0 && <small className={diff > 0 ? 'is-up' : 'is-down'}> · geçen aya göre {diff > 0 ? '▲' : '▼'} {tl(Math.abs(diff))}</small>}</span>
          <b className={operating(report) < 0 ? 'is-neg' : ''}>{signedTl(operating(report))}</b>
        </li>
        {!!report.windfall && <li className="mc-row"><span>Dönüş ödülü (2×)</span><b>{signedTl(report.windfall)}</b></li>}
        {!!report.debtPayment && <li className="mc-row"><span>Yeniden yapılandırma taksiti</span><b className="is-neg">{signedTl(-report.debtPayment)}</b></li>}
        {!!report.credit?.principal && <li className="mc-row"><span>{CREDIT_LINE_LABELS.principal}</span><b className="is-neg">{signedTl(-report.credit.principal)}</b></li>}
        {(report.moveCost > 0 || report.prepayment) && (
          <>
            {report.moveCost > 0 && <li className="mc-row">
              <span>Yatırım ve tek seferlik<small> · ekipman, taşınma, kurs, sertifika, belge, tazminat…</small></span>
              <b className="is-neg">{signedTl(-report.moveCost)}</b>
            </li>}
            {!!report.prepayment?.received && <li className="mc-row"><span>Peşin tahsilat</span><b>{signedTl(report.prepayment.received)}</b></li>}
            {!!report.prepayment?.applied && <li className="mc-row"><span>Peşin ödemeden karşılanan gelir</span><b>{tl(report.prepayment.applied)}</b></li>}
            {!!report.prepayment?.refunded && <li className="mc-row"><span>Peşin ödeme iadesi</span><b>{signedTl(-report.prepayment.refunded)}</b></li>}
            <li className="mc-row mc-total">
              <span>Kasaya etkisi</span>
              <b className={report.endingCash < report.startingCash ? 'is-neg' : ''}>{signedTl(report.endingCash - report.startingCash)}</b>
            </li>
          </>
        )}
      </ul>
      <p className="mc-foot">
        İtibar {repChange >= 0 ? '+' : '−'}{Math.abs(repChange)} → <b>{pf.reputation}</b>
        {report.lines.some((l) => l.late) && ` · geç teslimler %${LATE_DISCOUNT_PERCENT} indirimle ödendi`}
        {pf.branch && ` · ${CITIES[pf.branch.city].label} şubesi ${signedTl(branchResult(pf.branch, report.month, priceIndex(pf.seed, report.month)).net)} (dahil)`}
      </p>
      {wageRise && <p className="mc-foot">
        Ocak zammı: asgari ücret {tl(wageRise.from)} → <b>{tl(wageRise.to)}</b> (%{risePercent(wageRise.from, wageRise.to)}). Maaşlar, kira ve fiyatlar geçen yılın enflasyonuyla yükseldi.
      </p>}
      {headline && <article className="anniversary-card">
        <p>Bordro Gazetesi · {report.month / 12}. yıl</p>
        <h3>{headline}</h3>
        <p><strong>{state.profile?.companyName ?? 'Şirket'}</strong>, yılı {OFFICE_NAMES[pf.level].toLocaleLowerCase('tr-TR')} seviyesinde ve {pf.clients.length} aktif müşteriyle kapattı. Sektör itibarı {pf.reputation}/100.</p>
      </article>}
      {isYearEnd(report.month) && <YearEnd report={report} history={pf.history} />}
      {report.departed.length > 0 && <p className="feedback feedback-warning">{report.departed.map(name).join(', ')} ile sözleşme sona erdi.</p>}
    </>
  )
}

export function goalText(goal: PortfolioGoal): string {
  switch (goal.id) {
    case 'ontime': return 'Tüm teslimler ödeme gününe yetişsin'
    case 'load': return `Doluluk %${BUSY_LOAD_PERCENT}–100 arasında olsun`
    case 'cash': return `Ay sonu kasan ${goalTl(goal.target)} olsun`
    case 'clients': return `Ay sonunda en az ${countText(goal.target)} müşterin olsun`
    case 'noerror': return 'Hata telafisi ödemeden bitir'
  }
}

/** Live status: ok = already holding, fail = already lost, wait = decided at month close. */
export function goalLive(goal: PortfolioGoal, pf: NonNullable<GameState['portfolio']>, cash: number, load: number): 'ok' | 'fail' | 'wait' {
  switch (goal.id) {
    case 'ontime': return pf.clients.some((c) => c.late) ? 'fail' : 'wait'
    case 'load': return load >= BUSY_LOAD_PERCENT && load <= 100 ? 'ok' : 'fail'
    case 'cash': return cash - (pf.prepaymentCash?.received ?? 0) + pf.clients.reduce((sum, client) => sum + (activePrepayment(pf, client.id) ? 0 : client.paid), 0) + pf.eventNet >= goal.target ? 'ok' : 'wait'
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
        <div><span>Yıllık gelir</span><strong>{tl(y.income)}</strong></div>
        <div><span>Yıllık gider</span><strong>− {tl(y.expenses)}</strong></div>
        <div className="report-total"><span>Yıllık net</span><strong>{y.net < 0 ? '− ' : '+ '}{tl(Math.abs(y.net))}</strong></div>
      </div>
      <small>
        {y.best && `En iyi ay ${monthName(y.best.month)} (${tl(y.best.net)}). `}{y.worst && y.worst.month !== y.best?.month ? `En zayıf ay ${monthName(y.worst.month)}. ` : ''}
        {y.cleanMonths}/{y.months} ay gecikmesiz, {y.errorLines} hatalı teslim. Not: {grade}.
      </small>
    </div>
  )
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts a number toward its target (instant under reduced motion). */
function useCountUp(target: number, ms = 450, still = false): number {
  const [value, setValue] = useState(() => (still || reducedMotion() ? target : 0))
  useEffect(() => {
    if (still || reducedMotion()) { setValue(target); return }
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
  }, [target, ms, still])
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

/** Full-screen "month closed" body: payments one by one, a running total, stars, goals, then costs and the result. */
/** Goal status as a drawn icon: the ✗/○ glyphs are missing from some iOS fonts and left an empty slot. */
function GoalMark({ state }: { state: 'ok' | 'fail' | 'open' }) {
  return (
    <span className="goal-mark" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="14" height="14">
        {state === 'ok' && <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
        {state === 'fail' && <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
        {state === 'open' && <circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />}
      </svg>
    </span>
  )
}

/** `animate` plays the payments in one by one; off when the report is reopened (tab switch, reload), so it shows at once. */
export function MonthClose({ state, animate = true }: { state: GameState; animate?: boolean }) {
  const pf = state.portfolio!
  const report = pf.history[pf.history.length - 1]
  const lines = report?.lines ?? []
  const still = !animate || reducedMotion()
  const [shown, setShown] = useState(() => (still ? lines.length : 0))
  useEffect(() => {
    if (shown >= lines.length) return
    const timer = window.setTimeout(() => setShown((n) => n + 1), 150)
    return () => window.clearTimeout(timer)
  }, [shown, lines.length])
  const done = shown >= lines.length
  // A tick for every collected line, then the till (or a groan) and a fanfare for goals met.
  useEffect(() => { if (shown > 0 && !done) sfx('tick') }, [shown, done])
  useEffect(() => {
    if (!done || !report || !animate) return
    sfx(report.net < 0 ? 'bad' : 'cash')
    if (!report.goals.some((g) => g.met)) return
    const timer = window.setTimeout(() => sfx('goal'), 450)
    return () => window.clearTimeout(timer)
  }, [done, report])
  const running = lines.slice(0, shown).reduce((sum, l) => sum + l.paid, 0)
  const shownValue = useCountUp(done && report ? report.net : running, 450, still)
  if (!report) return <p role="alert">Dönem raporu bulunamadı.</p>
  const stars = monthStars(lines)
  const label = stars === 3 ? 'Kusursuz ay' : stars === 2 ? 'İyi ay' : 'Zor ay'
  const met = report.goals.filter((g) => g.met)
  const name = (id: string) => catalogEntry(id)?.name ?? id
  return (
    <div className="mc">
      <div className="mc-hero">
        <div>
          <span className="mc-sub">{done ? 'Ayın net sonucu' : 'Tahsilat'}</span>
          <strong className={`mc-net${done ? (report.net < 0 ? ' is-neg' : ' is-pos') : ''}`}>{done ? signedTl(shownValue) : `+ ${tl(shownValue)}`}</strong>
          {done && <span className="mc-sub">Kasa {tl(report.endingCash)}</span>}
        </div>
        {done && <div className="mc-rating">
          <div className="mc-stars is-in" role="img" aria-label={`${stars}/3 yıldız`}>
            {[1, 2, 3].map((n) => <span key={n} className={n <= stars ? '' : 'off'} aria-hidden="true">{n <= stars ? '★' : '☆'}</span>)}
          </div>
          <span className="mc-sub">{label}</span>
        </div>}
      </div>
      {done && report.goals.length > 0 && (
        <div className="mc-goals">
          {met.length > 0 && <div className="mc-burst" aria-hidden="true">{BURST.map((b, i) => <i key={i} style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--d': b.d, '--c': b.c } as React.CSSProperties} />)}</div>}
          <h3 className="section-label">HEDEFLER · {met.length}/{report.goals.length}</h3>
          <ul className="goal-list">
            {report.goals.map((goal) => (
              <li key={goal.id} className={`goal goal-${goal.met ? 'ok' : 'fail'}`}>
                <GoalMark state={goal.met ? 'ok' : 'fail'} />
                <span className="goal-text">{goalText(goal)}</span>
                <b className="goal-reward">{goal.met ? `+${tl(goalReward(goal))}` : '—'}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
      <h3 className="section-label">TAHSİLAT</h3>
      <ul className="mc-rows" aria-label="Müşteri ödemeleri">
        {lines.slice(0, shown).map((line) => (
          <li key={line.clientId} className="mc-row">
            {catalogEntry(line.clientId) && <SectorIcon sector={catalogEntry(line.clientId)!.sector} size={26} />}
            <span>{name(line.clientId)}</span>
            {line.late && <em className="mc-tag is-late">gecikti</em>}
            {line.penalty > 0 && <em className="mc-tag">hata</em>}
            <b>+ {tl(line.paid)}</b>
          </li>
        ))}
      </ul>
      {done && <MonthCosts state={state} />}
    </div>
  )
}
