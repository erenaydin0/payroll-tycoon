/** Answering event cards and the week step (see steps.ts). */
import { resolveEvent } from '../eventRules'
import { rejected, withFeedback, type GameAction, type GameState } from './state'
import type { Portfolio } from '../portfolio/model'
import { workWeek } from './steps'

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

    case 'WORK_WEEK':
      return workWeek(state, pf)
  }
}
