/**
 * The named cast's Kaşe services and Tekir's cat (E3, MOBIL_GECIS.md 6.1–6.3). The paid ones are `PaidCastAction`s:
 * only the account reducer sends them (src/account/paidPeople.ts, BUY_PEOPLE) after checking the wallet, `kase` must
 * equal the price (otherwise NOT_PAID), and the wallet is debited only on success. Rules in castRules.ts.
 */
import { rejected, withFeedback, type GameAction, type GameState, type PaidCastAction } from './state'
import { ADVISOR, BREW, CAST_KASE, CAT_PETS_MAX, NIGHT_CARE } from '../portfolio/castRules'
import { portfolioMonth, type Portfolio } from '../portfolio/model'
import { hasStaff } from '../portfolio/staff'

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

export function castActions(state: GameState, pf: Portfolio, action: CastAction | PaidCastAction): GameState {
  if ('kase' in action && action.kase !== castPrice(action)) return rejected(state, 'NOT_PAID', 'Bu hizmet için Kaşe ödemesi gerekir.')
  switch (action.type) {
    case 'CEM_NIGHT': {
      if (!hasStaff(pf, 'cem')) return rejected(state, 'NO_CEM', 'Gece bakımını Bilgi işlemci Cem yapar; önce onu işe al.')
      if (pf.nightCare) return rejected(state, 'NIGHT_DONE', 'Bu ay gece bakımı yapıldı; sıradaki ay yine açılır.')
      return withFeedback({ ...state, portfolio: { ...pf, nightCare: true } }, 'success', 'NIGHT_CARE',
        `Cem gece bakımını yaptı: bu ay bütün ekipte kapasite +%${NIGHT_CARE.capacityPercent}.`)
    }

    case 'KOKSAL_ADVISOR': {
      if (pf.koksal) return rejected(state, 'KOKSAL_HERE', 'Köksal Bey zaten ekipte.')
      if (pf.level < ADVISOR.floor) return rejected(state, 'LEVEL_REQUIRED', `Köksal Bey ${ADVISOR.floor}. kattan danışman olarak gelir.`)
      if (pf.advisor !== undefined) return rejected(state, 'ADVISOR_ON', `Köksal Bey ${pf.advisor}. ayın sonuna kadar zaten danışman.`)
      const until = portfolioMonth(pf) + ADVISOR.months - 1
      return withFeedback({ ...state, portfolio: { ...pf, advisor: until } }, 'success', 'ADVISOR_HIRED',
        `Köksal Bey ${until}. ayın sonuna kadar haftada iki gün danışman: kapasite +%${ADVISOR.capacityPercent}, hata payı −${ADVISOR.error}. Maaşı yok.`)
    }

    case 'TEKIR_BREW': {
      if (!pf.tekir) return rejected(state, 'NO_TEKIR', 'Özel demlemeyi Tekir Abi kurar; önce onu işe al.')
      if (pf.brew) return rejected(state, 'BREW_HERE', 'Semaver zaten ofiste.')
      return withFeedback({ ...state, portfolio: { ...pf, brew: true } }, 'success', 'BREW_SET',
        `Tekir Abi semaveri ve Türk kahvesi köşesini kurdu: çay planlarının moral etkisi +${BREW.morale}.`)
    }

    case 'TEKIR_CAT': {
      if (!pf.tekir) return rejected(state, 'NO_TEKIR', 'Kedi Tekir Abi’yle gelir; önce onu işe al.')
      if (pf.cat !== undefined) return rejected(state, 'CAT_HERE', 'Kedi zaten ofiste.')
      return withFeedback({ ...state, portfolio: { ...pf, cat: 0 } }, 'success', 'CAT_CAME', 'Tekir’in kedisi ofise taşındı. Dokununca miyavlar.')
    }

    case 'PET_CAT': {
      if (pf.cat === undefined) return rejected(state, 'NO_CAT', 'Ofiste kedi yok.')
      return { ...state, portfolio: { ...pf, cat: Math.min(CAT_PETS_MAX, pf.cat + 1) }, feedback: null }
    }
  }
}
