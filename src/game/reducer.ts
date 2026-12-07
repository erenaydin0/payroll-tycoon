/**
 * The one entry point: `gameReducer(state, action)`. Time actions go to the clock (clockActions.ts); every other
 * action is a player decision or a step (stepReducer.ts). Two modes:
 * - step mode (no `clock`): bots, tests and screenshot scenarios advance with `WORK_WEEK` and `NEXT_MONTH`;
 * - clock mode: `TICK` advances the weeks, the step actions are refused, and a player decision also tells the
 *   clock the player is present (a closed office opens again).
 */
import { arrive, clockReducer, startClock } from './clockActions'
import { rejected, type ClockAction, type GameAction, type GameState } from './state'
import { stepReducer } from './stepReducer'

const CLOCK_ACTIONS: ReadonlySet<GameAction['type']> = new Set<ClockAction['type']>(['TICK', 'APP_PAUSE', 'APP_RESUME', 'COFFEE_BREAK', 'AD_SKIP', 'FINISH_MONTH', 'START_VACATION', 'END_VACATION', 'CLAIM_AWAY_BONUS', 'ACK_AWAY_SUMMARY', 'SET_ORDERS', 'SET_VIP'])

const isClockAction = (action: GameAction): action is ClockAction => CLOCK_ACTIONS.has(action.type)

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (isClockAction(action)) return clockReducer(state, action)
  if (state.clock && (action.type === 'WORK_WEEK' || action.type === 'NEXT_MONTH')) {
    return rejected(state, 'CLOCK_RUNNING', 'Haftalar saatle kendiliğinden geçiyor.')
  }
  const next = stepReducer(state.clock ? arrive(state, state.clock.lastTickAt) : state, action)
  return action.type === 'ACCEPT_CLIENT' && action.now !== undefined ? startClock(next, action.now) : next
}
