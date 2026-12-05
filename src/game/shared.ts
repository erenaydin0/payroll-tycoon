/** Helpers shared by the portfolio action handlers. */
import { formatMoney } from './money'
import { rejected, safeSubtract, withFeedback, type FeedbackKind, type GameState } from './state'
import { catalogEntry } from '../portfolio/catalog'
import type { Portfolio } from '../portfolio/model'

export const tl = (minor: number) => formatMoney(Math.round(minor / 100) * 100).replace(/,00 TL$/, ' TL')

/** Cash after paying `cost`, or the rejection code when the purchase cannot go through. */
export function spend(state: GameState, cost: number): number | 'INSUFFICIENT_CASH' | 'AMOUNT_OVERFLOW' {
  if (state.cash < cost) return 'INSUFFICIENT_CASH'
  const cash = safeSubtract(state.cash, cost)
  return cash === null ? 'AMOUNT_OVERFLOW' : cash
}

/** Pay `cost` from the cash: the new cash, or the ready-made rejection state when it cannot be paid. */
export function charge(state: GameState, cost: number): number | GameState {
  const spent = spend(state, cost)
  if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
  return spent
}

export const nameOf = (id: string) => catalogEntry(id)?.name ?? id

/** Builds the `update` helper the handlers use to replace the portfolio and set feedback in one step. */
export const portfolioUpdater = (state: GameState) => (next: Portfolio, kind: FeedbackKind, code: string, message: string): GameState =>
  withFeedback({ ...state, portfolio: next }, kind, code, message)
