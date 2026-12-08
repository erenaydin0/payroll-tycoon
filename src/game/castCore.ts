/**
 * The named cast's action types and Kaşe prices (E3), shared by the cast steps (castActions.ts) and the BUY_PEOPLE
 * price check (peopleActions.ts). The reducer reaches the steps statically (portfolioActions.ts); nothing installs
 * itself on import (H3b).
 */
import { CAST_KASE } from '../portfolio/castRules'
import type { GameAction, PaidCastAction } from './state'

export type CastAction = Extract<GameAction, { type: 'PET_CAT' }>
export type CastRequest = PaidCastAction extends infer A ? (A extends PaidCastAction ? Omit<A, 'kase'> : never) : never

/** The Kaşe price of a cast service. */
export function castPrice(action: CastRequest): number {
  switch (action.type) {
    case 'CEM_NIGHT': return CAST_KASE.night
    case 'KOKSAL_ADVISOR': return CAST_KASE.advisor
    case 'TEKIR_BREW': return CAST_KASE.brew
    case 'TEKIR_CAT': return CAST_KASE.cat
  }
}
