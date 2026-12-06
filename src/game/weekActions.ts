/** Playing the week: answering event cards and working a week or closing the month. */
import { ACHIEVEMENT_REPUTATION, newlyEarned } from '../achievements'
import { resolveEvent, rollEvent } from '../eventRules'
import { nameOf, tl } from './shared'
import { rejected, withFeedback, type FeedbackKind, type GameAction, type GameState } from './state'
import { MAX_HISTORY, WEEKS_PER_MONTH, type Portfolio } from '../portfolio/model'
import { closeMonth, journeyStats, updateJourney } from '../portfolio/month'
import { activePrepayment } from '../portfolio/prepayment'
import { applyWeek } from '../portfolio/week'
import { TEA_BREAK_MORALE, TEA_BREAK_WEEK } from '../crew'
import { clampReputation } from '../shop'
import { pendingRenewals } from '../portfolio/renewal'

export type WeekAction = Extract<GameAction, { type: 'RESOLVE_EVENT' | 'WORK_WEEK' }>

export function weekActions(state: GameState, pf: Portfolio, action: WeekAction): GameState {
  switch (action.type) {
    case 'RESOLVE_EVENT': {
      const outcome = resolveEvent(pf, action.choice, state.month)
      if (!outcome) return rejected(state, 'NO_EVENT', 'Yanıtlanacak bir olay kartı yok.')
      // Event money, like client payments, is booked at month end (it is tracked in portfolio.eventNet).
      if (!Number.isSafeInteger(outcome.portfolio.eventNet)) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      const previousCounts = new Map(pf.clients.map((client) => [client.id, client.payrolls]))
      const changes = outcome.portfolio.clients.flatMap(({ id, payrolls }) => {
        const from = previousCounts.get(id)
        return from !== undefined && from !== payrolls ? [{ id, from, to: payrolls }] : []
      })
      return withFeedback({ ...state, portfolio: outcome.portfolio, ...(changes.length > 0 && { payrollNotice: changes }) }, outcome.kind, 'EVENT_RESOLVED', outcome.message)
    }

    case 'WORK_WEEK': {
      if (pf.event) return rejected(state, 'EVENT_PENDING', 'Önce olay kartını yanıtla.')
      if (pendingRenewals(pf, state.month).length > 0) return rejected(state, 'RENEWAL_PENDING', 'Önce büyük müşterilerin sözleşme yenileme kararını ver.')
      const result = applyWeek(pf)
      const gained = result.collectedNow.reduce((sum, line) => sum + (activePrepayment(pf, line.id) ? 0 : line.paid), 0)
      if (!Number.isSafeInteger(result.portfolio.collected)) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor; hafta işlenemedi.')
      // Payments are booked at month end, so a week's toast stays short: what was delivered and what is still open.
      const delivered = result.collectedNow.length
      const late = result.newlyLate.length
      const summary = `${pf.week}. hafta bitti` + (delivered ? ` · ${delivered} teslim${gained ? ` (${tl(gained)} ay sonunda)` : ''}` : '') + (late ? ` · ${late} gecikti` : '')
      const teaBreak = pf.tekin && pf.employees.length > 0 && pf.week === TEA_BREAK_WEEK ? ` · Tekir Abi’nin molası: moral +${TEA_BREAK_MORALE}` : ''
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
      const closed = closeMonth(workedPortfolio, state.month, state.monthStartingCash)
      if (!Number.isSafeInteger(closed.report.endingCash)) {
        return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor; ay kapatılamadı.')
      }
      const departed = closed.report.departed
      const history = [...workedPortfolio.history, closed.report].slice(-MAX_HISTORY)
      const won = newlyEarned(pf.achievements, {
        portfolio: { ...workedPortfolio, clients: closed.survivors },
        report: closed.report,
        history,
        cash: closed.report.endingCash,
        reputation: closed.reputation,
      })
      // Purchases (desks, gear, a move) are investments: the toast leads with what running the office earned.
      const operatingNet = closed.report.net + closed.report.moveCost
      const wonText = won.length > 0 ? ` · Başarım: ${won.map((item) => item.title).join(', ')}` : ''
      return withFeedback(
        {
          ...state,
          phase: 'monthReport',
          cash: closed.report.endingCash,
          portfolio: {
            ...result.portfolio,
            clients: closed.survivors,
            prepayments: closed.prepayments,
            reputation: clampReputation(closed.reputation + ACHIEVEMENT_REPUTATION * won.length),
            employees: closed.employees,
            achievements: [...pf.achievements, ...won.map((item) => item.id)],
            collected: closed.report.income,
            history,
            journey: updateJourney(journeyStats(workedPortfolio), closed.report, workedPortfolio.clients),
          },
        },
        departed.length > 0 || kind === 'warning' ? 'warning' : 'success',
        'MONTH_CLOSED',
        (departed.length > 0
          ? `Ay kapandı · ${departed.map(nameOf).join(', ')} ayrıldı`
          : `Ay kapandı · işletme ${operatingNet < 0 ? '−' : '+'}${tl(Math.abs(operatingNet))}${closed.report.moveCost > 0 ? ` · yatırım ve tek seferlik −${tl(closed.report.moveCost)} · kasaya ${closed.report.endingCash < closed.report.startingCash ? '−' : '+'}${tl(Math.abs(closed.report.endingCash - closed.report.startingCash))}` : ''}`) + wonText,
      )
    }
  }
}
