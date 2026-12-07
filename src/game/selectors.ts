/** Small read-only questions the screens ask about the state. */
import type { GameState } from './state'

/**
 * The player can make decisions now: hire, buy, sign, drop, negotiate, change the plans. With the real-time clock
 * this holds in every week of the month (it replaced the old week-1-only gates); only the step-mode month report and
 * the time before the contract are closed.
 */
export function canDecide(state: Pick<GameState, 'portfolio' | 'phase'>): boolean {
  return !!state.portfolio && state.phase === 'week'
}
