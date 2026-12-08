/** Answering event cards and the week step (see steps.ts). */
import { resolveEvent } from '../eventRules'
import { rejected, withFeedback, type GameAction, type GameState } from './state'
import type { Portfolio } from '../portfolio/model'
import { workWeek } from './steps'
import { charge } from './shared'

export type WeekAction = Extract<GameAction, { type: 'RESOLVE_EVENT' | 'WORK_WEEK' }>

export function weekActions(state: GameState, pf: Portfolio, action: WeekAction): GameState {
  switch (action.type) {
    case 'RESOLVE_EVENT': {
      const outcome = resolveEvent(pf, action.choice, state.month)
      if (!outcome) return rejected(state, 'NO_EVENT', 'Yanıtlanacak bir olay kartı yok.')
      // Event money, like client payments, is booked at month end (it is tracked in portfolio.eventNet).
      if (!Number.isSafeInteger(outcome.portfolio.eventNet)) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      // A price paid at once (the opportunity card) leaves the cash now and is a one-off of the month.
      let paid: GameState = state
      if (outcome.cost) {
        const cash = charge(state, outcome.cost)
        if (typeof cash !== 'number') return cash
        paid = { ...state, cash }
        outcome.portfolio = { ...outcome.portfolio, oneOff: outcome.portfolio.oneOff + outcome.cost }
      }
      const previousCounts = new Map(pf.clients.map((client) => [client.id, client.payrolls]))
      const changes = outcome.portfolio.clients.flatMap(({ id, payrolls }) => {
        const from = previousCounts.get(id)
        return from !== undefined && from !== payrolls ? [{ id, from, to: payrolls }] : []
      })
      return withFeedback({ ...paid, portfolio: outcome.portfolio, ...(changes.length > 0 && { payrollNotice: changes }) }, outcome.kind, 'EVENT_RESOLVED', outcome.message)
    }

    case 'WORK_WEEK':
      return workWeek(state, pf)
  }
}
