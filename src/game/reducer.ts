/**
 * The one entry point: `gameReducer(state, action)`. Time actions go to the clock (clockActions.ts); every other
 * action is a player decision or a step (stepReducer.ts). Two modes:
 * - step mode (no `clock`): bots, tests and screenshot scenarios advance with `WORK_WEEK` and `NEXT_MONTH`;
 * - clock mode: `TICK` advances the weeks, the step actions are refused, and a player decision also tells the
 *   clock the player is present (a closed office opens again), except the passive acknowledgements the app sends
 *   by itself (`PASSIVE_ACTIONS`).
 */
import { arrive, clockReducer, startClock } from './clockActions'
import { rejected, type ClockAction, type CoreAction, type GameState, type PaidClockAction, type PaidPeopleAction, type PaidSalesAction } from './state'
import { stepReducer } from './stepReducer'
import { portfolioReducer } from './portfolioActions'

const CLOCK_ACTIONS: ReadonlySet<CoreAction['type']> = new Set<(ClockAction | PaidClockAction)['type']>(['TICK', 'APP_PAUSE', 'APP_RESUME', 'COFFEE_BREAK', 'AD_SKIP', 'FINISH_MONTH', 'START_VACATION', 'END_VACATION', 'CLAIM_AWAY_BONUS', 'SECOND_CHANCE', 'ACK_AWAY_SUMMARY', 'SET_ORDERS', 'SET_VIP'])

const PAID_PEOPLE: ReadonlySet<CoreAction['type']> = new Set<PaidPeopleAction['type']>(['REFRESH_CANDIDATES', 'REFERENCE_CHECK', 'HEADHUNT', 'CREATE_EMPLOYEE', 'SECOND_INTERN', 'HIRE_TEKIR', 'CAREER_FAIR', 'CEM_NIGHT', 'KOKSAL_ADVISOR', 'TEKIR_BREW', 'TEKIR_CAT'])
const PAID_SALES: ReadonlySet<CoreAction['type']> = new Set<PaidSalesAction['type']>(['PREP_FILE', 'RECALL_LEAD', 'FIND_LEAD', 'KOKSAL_AGAIN'])
const isPaidPeopleAction = (action: CoreAction): action is PaidPeopleAction | PaidSalesAction => PAID_PEOPLE.has(action.type) || PAID_SALES.has(action.type)

const isClockAction = (action: CoreAction): action is ClockAction | PaidClockAction => CLOCK_ACTIONS.has(action.type)

/**
 * Actions the app sends by itself, without a tap: they never count as the player being present, so they cannot
 * reopen a closed office or keep it open. `ACK_PAYROLL_NOTICE` is cleared automatically as soon as the notice shows
 * (App.tsx), `ACK_CEREMONY` once the ceremony has been shown. `ACK_RESTRUCTURE` stays a presence action: it is only sent by the "Devam et" button the player taps.
 */
export const PASSIVE_ACTIONS: ReadonlySet<CoreAction['type']> = new Set<CoreAction['type']>(['ACK_PAYROLL_NOTICE', 'ACK_CEREMONY'])

export function gameReducer(state: GameState, action: CoreAction): GameState {
  if (isClockAction(action)) return clockReducer(state, action)
  if (state.clock && (action.type === 'WORK_WEEK' || action.type === 'NEXT_MONTH')) {
    return rejected(state, 'CLOCK_RUNNING', 'Haftalar saatle kendiliğinden geçiyor.')
  }
  const present = state.clock && !PASSIVE_ACTIONS.has(action.type)
  if (isPaidPeopleAction(action)) return portfolioReducer(present ? arrive(state, state.clock!.lastTickAt) : state, action)
  const next = stepReducer(present ? arrive(state, state.clock!.lastTickAt) : state, action)
  return action.type === 'ACCEPT_CLIENT' && action.now !== undefined ? startClock(next, action.now) : next
}
