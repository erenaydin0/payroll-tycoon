/**
 * The two step functions of the game loop: work one week (closing the month after week four) and start the next
 * month. The `WORK_WEEK` and `NEXT_MONTH` actions call them for the bots, tests and screenshot scenarios (step
 * mode); `TICK` calls the very same functions when the clock reaches a week boundary (clock mode).
 */
import { calendarNote, monthName } from '../calendar'
import { CEREMONY_TITLES } from '../goals/ceremony'
import { updateCareer } from '../goals/career'
import { MILESTONE_REPUTATION, newMilestones } from '../goals/milestones'
import { TEA_BREAK_MORALE, TEA_BREAK_WEEK } from '../crew'
import { rollEvent } from '../eventRules'
import { MAX_HISTORY, WEEKS_PER_MONTH, type Portfolio } from '../portfolio/model'
import { closeMonth, journeyStats, startMonth, updateJourney } from '../portfolio/month'
import { activePrepayment } from '../portfolio/prepayment'
import { pendingRenewals } from '../portfolio/renewal'
import { afterDebtPayment, restructure, restructuringDue } from '../portfolio/restructuring'
import { retireStaff } from '../portfolio/leavers'
import { resignRisk, resignStaff } from '../portfolio/peopleRisk'
import { DERYA, hasStaff } from '../portfolio/staff'
import { applyWeek } from '../portfolio/week'
import { clampReputation } from '../shop'
import { nameOf, tl } from './shared'
import { rejected, safeAdd, withFeedback, type FeedbackKind, type GameState } from './state'

/** Work the current week; after week four the month closes and the state waits in `monthReport` for `nextMonth`. */
export function workWeek(state: GameState, pf: Portfolio): GameState {
  if (pf.event) return rejected(state, 'EVENT_PENDING', 'Önce olay kartını yanıtla.')
  if (pendingRenewals(pf, state.month).length > 0) return rejected(state, 'RENEWAL_PENDING', 'Önce büyük müşterilerin sözleşme yenileme kararını ver.')
  const result = applyWeek(pf)
  const gained = result.collectedNow.reduce((sum, line) => sum + (activePrepayment(pf, line.id) ? 0 : line.paid), 0)
  if (!Number.isSafeInteger(result.portfolio.collected)) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor; hafta işlenemedi.')
  // Payments are booked at month end, so a week's toast stays short: what was delivered and what is still open.
  const delivered = result.collectedNow.length
  const late = result.newlyLate.length
  const summary = `${pf.week}. hafta bitti` + (delivered ? ` · ${delivered} teslim${gained ? ` (${tl(gained)} ay sonunda)` : ''}` : '') + (late ? ` · ${late} gecikti` : '')
  const teaBreak = pf.tekir && pf.employees.length > 0 && pf.week === TEA_BREAK_WEEK ? ` · Tekir Abi’nin molası: moral +${TEA_BREAK_MORALE}` : ''
  const kind: FeedbackKind = late > 0 ? 'warning' : gained > 0 ? 'success' : 'info'
  if (pf.week < WEEKS_PER_MONTH) {
    const nextWeek = pf.week + 1
    const advanced: Portfolio = { ...result.portfolio, week: nextWeek, weekMod: 0, crisisLoss: 0 }
    const event = rollEvent(advanced, state.month, nextWeek)
    return withFeedback(
      { ...state, portfolio: { ...advanced, event } },
      kind,
      'WEEK_DONE',
      event ? `${summary}${teaBreak} · olay kartı var` : summary + teaBreak,
    )
  }
  const workedPortfolio = result.portfolio
  const closed = closeMonth(workedPortfolio, state.month, state.monthStartingCash, state.orders.kmh)
  if (!Number.isSafeInteger(closed.report.endingCash)) {
    return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor; ay kapatılamadı.')
  }
  const departed = closed.report.departed
  const history = [...workedPortfolio.history, closed.report].slice(-MAX_HISTORY)
  const won = newMilestones(pf.milestones, {
    portfolio: { ...workedPortfolio, clients: closed.survivors },
    report: closed.report,
    history,
    cash: closed.report.endingCash,
    reputation: closed.reputation,
  })
  // Purchases (gear, a move) are investments: the toast leads with what running the office earned.
  const operatingNet = closed.report.net + closed.report.moveCost
  const wonText = won.length > 0 ? ` · Kilometre taşı: ${won.map((item) => item.title).join(', ')} (itibar +${MILESTONE_REPUTATION * won.length})` : ''
  const portfolio: Portfolio = {
    ...result.portfolio,
    clients: closed.survivors,
    prepayments: closed.prepayments,
    reputation: clampReputation(closed.reputation + MILESTONE_REPUTATION * won.length),
    employees: closed.employees,
    milestones: [...pf.milestones, ...won.map((item) => item.id)],
    collected: closed.report.income,
    history,
    journey: updateJourney(journeyStats(workedPortfolio), closed.report, workedPortfolio.clients),
    restructuring: afterDebtPayment(workedPortfolio.restructuring, closed.report.debtPayment ?? 0),
    credit: closed.credit,
    // Caught by the SGK inspection: the worker is registered from now on and the incentives stop.
    ...(closed.incentiveBan !== undefined && { incentiveBan: closed.incentiveBan, informal: undefined }),
  }
  const career = updateCareer(state.career, portfolio, closed.report, closed.report.endingCash)
  const ceremony = career.ceremonies.at(-1)
  const ceremonyText = ceremony && ceremony.month === closed.report.month ? ` · Yılın Bordrocusu: ${ceremony.rank}. sıra · Unvan: ${CEREMONY_TITLES[ceremony.title].title}` : ''
  return withFeedback(
    { ...state, phase: 'monthReport', cash: closed.report.endingCash, portfolio, career },
    departed.length > 0 || kind === 'warning' ? 'warning' : 'success',
    'MONTH_CLOSED',
    (departed.length > 0
      ? `Ay kapandı · ${departed.map(nameOf).join(', ')} ayrıldı`
      : `Ay kapandı · işletme ${operatingNet < 0 ? '−' : '+'}${tl(Math.abs(operatingNet))}${closed.report.moveCost > 0 ? ` · yatırım ve tek seferlik −${tl(closed.report.moveCost)} · kasaya ${closed.report.endingCash < closed.report.startingCash ? '−' : '+'}${tl(Math.abs(closed.report.endingCash - closed.report.startingCash))}` : ''}`) + wonText + ceremonyText,
  )
}

/** Start the month after a closed one: restructuring when due, the month-start changes and the agenda card. */
export function nextMonth(state: GameState): GameState {
  if (!state.portfolio || state.phase !== 'monthReport') return rejected(state, 'INVALID_PHASE', 'Sonraki aya yalnızca ay raporundan geçilir.')
  const upcoming = safeAdd(state.month, 1)
  if (upcoming === null) return rejected(state, 'MONTH_OVERFLOW', 'Dönem sınırı aşıldı; sonraki ay başlatılamadı.')
  const started = startMonth(state.portfolio, upcoming, state.cash)
  // Three red closes in a row: the company is restructured instead of going bankrupt, and the game goes on.
  const crisis = restructuringDue(state.portfolio) ? restructure(started.portfolio, upcoming, state.cash) : null
  const opening = crisis ? crisis.cash : state.cash
  // Retirements at the month start: severance is a one-off of the new month (cash = opening cash − one-offs).
  const retired = retireStaff(crisis ? crisis.portfolio : started.portfolio, upcoming)
  const resigned = resignStaff(retired.portfolio, upcoming)
  const leavers = [...retired.leavers, ...resigned.leavers]
  const cash = safeAdd(opening, -retired.severance) ?? opening
  const portfolio = resigned.portfolio
  // Month-start agenda card (month 4 is the scripted document-delay card, handled inside rollEvent).
  const monthPortfolio = { ...portfolio, event: rollEvent(portfolio, upcoming, 1) }
  const calendar = calendarNote(upcoming)
  const changes = started.changes.filter((change) => monthPortfolio.clients.some((client) => client.id === change.id))
  return withFeedback(
    {
      ...state,
      month: upcoming,
      phase: 'week',
      cash,
      monthStartingCash: opening,
      portfolio: monthPortfolio,
      payrollNotice: changes.length > 0 ? changes : undefined,
      ...(crisis && { restructureNotice: crisis.notice }),
    },
    crisis || calendar ? 'warning' : 'info',
    crisis ? 'RESTRUCTURED' : 'NEXT_MONTH_STARTED',
    (crisis
      ? `Şirket yeniden yapılandırıldı: ${tl(crisis.notice.debt)} borç 24 taksite bölündü, itibar düştü.`
      : calendar
      ? `${monthName(upcoming)}: ${calendar.title} · bu ay kapasite −%${Math.abs(calendar.capacityPercent)}, hata riski +${calendar.risk}.${monthPortfolio.event ? ' Ay başında bir olay kartı var.' : ''}`
      : `${upcoming}. ay başladı (${monthName(upcoming)}).${monthPortfolio.event ? ' Ay başında bir olay kartı var.' : ''}`)
      + (leavers.length > 0 ? ` ${leavers.map((l) => l.text).join(' ')}` : '') + deryaWarning(portfolio, upcoming),
  )
}

/** Derya Hanım's early warning at the month start (staff.ts): who is likely to resign, so the player can act first. */
function deryaWarning(pf: Portfolio, month: number): string {
  if (!hasStaff(pf, 'derya')) return ''
  const names = pf.employees.filter((e) => resignRisk(pf, e, month).chance >= DERYA.riskChance).map((e) => e.name)
  if (names.length === 0) return ''
  return ` Derya Hanım uyarıyor: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` ve ${names.length - 3} kişi daha` : ''} ayrılmayı düşünüyor.`
}
