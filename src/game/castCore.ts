/**
 * The startup half of the named cast's actions (E3): the Kaşe prices, petting Tekir's cat, and the hook the paid
 * services plug into. The services themselves (src/game/castActions.ts) are only ever sent by the account reducer's
 * BUY_PEOPLE buyer (src/account/paidPeople.ts, a lazy chunk), which imports them; they install themselves on import
 * (`installCastServices`), so the main chunk carries none of their rules or texts. A service sent before that is
 * refused with `CAST_LOADING` and changes nothing (the same pattern as salesCore.ts `SALES_LOADING`).
 */
import { CAST_KASE, CAT_PETS_MAX } from '../portfolio/castRules'
import type { Portfolio } from '../portfolio/model'
import { rejected, type GameAction, type GameState, type PaidCastAction } from './state'

export type CastAction = Extract<GameAction, { type: 'PET_CAT' }>
export type CastRequest = PaidCastAction extends infer A ? (A extends PaidCastAction ? Omit<A, 'kase'> : never) : never
type CastServices = (state: GameState, pf: Portfolio, action: PaidCastAction) => GameState

/** The Kaşe price of a cast service. */
export function castPrice(action: CastRequest): number {
  switch (action.type) {
    case 'CEM_NIGHT': return CAST_KASE.night
    case 'KOKSAL_ADVISOR': return CAST_KASE.advisor
    case 'TEKIR_BREW': return CAST_KASE.brew
    case 'TEKIR_CAT': return CAST_KASE.cat
  }
}

let services: CastServices | null = null

export function installCastServices(step: CastServices): void {
  services = step
}

export function castActions(state: GameState, pf: Portfolio, action: CastAction | PaidCastAction): GameState {
  if (action.type === 'PET_CAT') {
    if (pf.cat === undefined) return rejected(state, 'NO_CAT', 'Ofiste kedi yok.')
    return { ...state, portfolio: { ...pf, cat: Math.min(CAT_PETS_MAX, pf.cat + 1) }, feedback: null }
  }
  return services ? services(state, pf, action) : rejected(state, 'CAST_LOADING', 'Hizmet hazırlanıyor; birazdan yeniden dene.')
}
