/**
 * Recruiting decisions (E1): re-advertising for TL and the Kaşe-paid people services. The paid ones are
 * `PaidPeopleAction`s: only the account reducer sends them (src/account/paidPeople.ts), after checking the wallet, and
 * `kase` must equal the price or the action is refused with NOT_PAID; the wallet is debited only on success.
 */
import { charge, tl } from './shared'
import { rejected, withFeedback, type GameAction, type GameState, type PaidCastAction, type PaidPeopleAction } from './state'
import { castPrice } from './castActions'
import { hireSlots } from '../portfolio/capacity'
import { RARITIES, cardOf } from '../portfolio/card'
import { fillVacancies } from '../portfolio/leavers'
import { portfolioMonth, type Portfolio } from '../portfolio/model'
import { mulberry32 } from '../portfolio/random'
import { FAIR, careerFair, MAX_EXTRA_CANDIDATES, PEOPLE_KASE, READVERTISE, RECRUIT_FLOOR, createProblem, createdEmployee, extraCandidates, headhuntCandidate, readvertisePrice, refreshPool } from '../portfolio/recruiting'
import { SPECIALTIES, isSpecialtyId } from '../portfolio/specialty'
import { CARD_TRAITS } from '../portfolio/traits'
import { hasStaff } from '../portfolio/staff'
import { tekirPay } from '../prices'

export type PeopleAction = Extract<GameAction, { type: 'READVERTISE' }>

/** A paid people action before the account reducer put the price on it. */
export type PeopleRequest = PaidPeopleAction extends infer A ? (A extends PaidPeopleAction ? Omit<A, 'kase'> : never) : never

/** The Kaşe price of a paid people action (what the account reducer charges). */
export function peoplePrice(action: PeopleRequest): number {
  switch (action.type) {
    case 'REFRESH_CANDIDATES': return PEOPLE_KASE.refresh
    case 'REFERENCE_CHECK': return PEOPLE_KASE.reference
    case 'HEADHUNT': return action.minRarity === 'epic' ? PEOPLE_KASE.headhunterEpic : PEOPLE_KASE.headhunter
    case 'CREATE_EMPLOYEE': return (action.request.rarity in PEOPLE_KASE.create ? PEOPLE_KASE.create[action.request.rarity as keyof typeof PEOPLE_KASE.create] : Number.NaN)
    case 'SECOND_INTERN': return PEOPLE_KASE.secondIntern
    case 'HIRE_TEKIR': return PEOPLE_KASE.tekir
    case 'CAREER_FAIR': return PEOPLE_KASE.fair
    default: return castPrice(action)
  }
}

const drawn = (pf: Portfolio) => pf.candidates.filter((c) => c.id.startsWith('c') || c.id.startsWith('r'))
const rarityText = (pool: Portfolio['candidates']) => pool.map((c) => RARITIES[cardOf(c).rarity].label).join(', ')

export function peopleActions(state: GameState, pf: Portfolio, action: PeopleAction | Exclude<PaidPeopleAction, PaidCastAction>): GameState {
  if (pf.level < RECRUIT_FLOOR) return rejected(state, 'LEVEL_REQUIRED', `İşe alım ${RECRUIT_FLOOR}. kattan açılır.`)
  if ('kase' in action && action.kase !== peoplePrice(action)) return rejected(state, 'NOT_PAID', 'Bu hizmet için Kaşe ödemesi gerekir.')
  const month = portfolioMonth(pf)
  switch (action.type) {
    case 'READVERTISE': {
      const used = pf.readvertised ?? 0
      if (used >= READVERTISE.perMonth) return rejected(state, 'READVERTISE_LIMIT', `İlan bu ay ${READVERTISE.perMonth} kez yeniden yayınlandı; sıradaki ay yine açılır.`)
      const price = readvertisePrice(pf, state.month)
      const cash = charge(state, price)
      if (typeof cash !== 'number') return cash
      const fresh = refreshPool(pf, state.month, false)
      return withFeedback({ ...state, cash, portfolio: { ...pf, candidates: fresh.candidates, poolDraw: fresh.draw, readvertised: used + 1, oneOff: pf.oneOff + price } },
        'success', 'READVERTISED', `İlan yeniden yayınlandı (${tl(price)}). Yeni adaylar: ${rarityText(drawn({ ...pf, candidates: fresh.candidates }))}.`)
    }

    case 'REFRESH_CANDIDATES': {
      const fresh = refreshPool(pf, state.month, true)
      const pool = drawn({ ...pf, candidates: fresh.candidates })
      return withFeedback({ ...state, portfolio: { ...pf, candidates: fresh.candidates, poolDraw: fresh.draw, pity: fresh.pity } },
        'success', 'POOL_REFRESHED', `Aday listesi yenilendi: ${rarityText(pool)}.${fresh.guaranteed ? ` Şans garantisi: bir ${RARITIES[fresh.guaranteed].label} aday geldi.` : ''}`)
    }

    case 'REFERENCE_CHECK': {
      const candidate = pf.candidates.find((c) => c.id === action.candidateId)
      if (!candidate) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu aday artık listede yok.')
      const card = cardOf(candidate)
      if (!card.hidden || card.revealed) return rejected(state, 'NOTHING_HIDDEN', `${candidate.name} için gizli bir özellik yok.`)
      const revealed = { ...candidate, card: { ...card, revealed: true as const } }
      return withFeedback({ ...state, portfolio: { ...pf, candidates: pf.candidates.map((c) => (c.id === candidate.id ? revealed : c)) } },
        'success', 'REFERENCE_CHECKED', `Referans kontrolü: ${candidate.name} “${CARD_TRAITS[card.hidden].label}” biri.`)
    }

    case 'HEADHUNT': {
      if (!isSpecialtyId(action.specialty) || (action.minRarity !== 'rare' && action.minRarity !== 'epic')) return rejected(state, 'BAD_REQUEST', 'Uzmanlık ve nadirlik seç.')
      if (action.minRarity === 'epic' && pf.level < RARITIES.epic.floor) return rejected(state, 'LEVEL_REQUIRED', `Epik aday için ${RARITIES.epic.floor}. kat gerekir.`)
      if (extraCandidates(pf).length >= MAX_EXTRA_CANDIDATES) return rejected(state, 'POOL_FULL', 'Aday listesi dolu; önce birini işe al.')
      const roll = mulberry32((pf.seed * 52_711 + month * 8_191 + extraCandidates(pf).length * 131 + (pf.poolDraw ?? 0) * 17) >>> 0)
      const candidate = headhuntCandidate(pf, state.month, action.specialty, action.minRarity, roll)
      return withFeedback({ ...state, portfolio: { ...pf, candidates: [...pf.candidates, candidate] } },
        'success', 'HEADHUNTED', `Yetenek avcısı ${SPECIALTIES[action.specialty].label.toLocaleLowerCase('tr')} uzmanı buldu: ${candidate.name} (${RARITIES[cardOf(candidate).rarity].label}).`)
    }

    case 'CREATE_EMPLOYEE': {
      if (hireSlots(pf) <= 0) return rejected(state, 'TEAM_FULL', 'Ofiste boş masa yok.')
      const problem = createProblem(pf, action.request)
      if (problem) return rejected(state, 'BAD_CREATION', problem)
      const person = createdEmployee(pf, state.month, action.request, pf.week)
      return withFeedback({ ...state, portfolio: { ...pf, employees: [...pf.employees, person], ...(pf.leavers && { leavers: fillVacancies(pf.leavers, 1) }) } },
        'success', 'EMPLOYEE_CREATED', `${person.name} ekibe katıldı (${RARITIES[action.request.rarity].label}, aylık brüt ${tl(person.salary)}). Sadık: rakip teklifleri ona işlemez.`)
    }

    case 'SECOND_INTERN': {
      if (pf.level < 3) return rejected(state, 'LEVEL_REQUIRED', 'İkinci stajyer 3. kattan açılır.')
      if (pf.intern <= 0) return rejected(state, 'NO_INTERN', 'Önce yılın stajyeri gelmeli.')
      if (pf.secondIntern) return rejected(state, 'INTERN_TAKEN', 'İkinci stajyer zaten burada.')
      return withFeedback({ ...state, portfolio: { ...pf, secondIntern: true } }, 'success', 'SECOND_INTERN', `İkinci stajyer staj bitene kadar (${pf.intern} ay) ekipte.`)
    }

    case 'HIRE_TEKIR': {
      if (pf.tekir) return rejected(state, 'TEKIR_HIRED_ALREADY', 'Tekir Abi zaten ofiste.')
      return withFeedback({ ...state, portfolio: { ...pf, tekir: true } }, 'success', 'TEKIR_HIRED',
        `Tekir Abi işe başladı (aylık ${tl(tekirPay(pf, state.month))}, maaşlarla birlikte ödenir). İlk çayı o getirdi.`)
    }

    case 'CAREER_FAIR': {
      if (!hasStaff(pf, 'derya')) return rejected(state, 'NO_DERYA', 'Kariyer fuarına Derya Hanım gider; önce onu işe al.')
      if (pf.fair) return rejected(state, 'FAIR_DONE', 'Bu ay kariyer fuarına gidildi; sıradaki ay yine açılır.')
      if (extraCandidates(pf).length + FAIR.candidates > MAX_EXTRA_CANDIDATES) return rejected(state, 'POOL_FULL', 'Aday listesi dolu; önce birini işe al.')
      const fair = careerFair(pf, state.month)
      return withFeedback({ ...state, portfolio: { ...pf, candidates: fair.candidates, pity: fair.pity, fair: true } }, 'success', 'CAREER_FAIR',
        `Derya Hanım kariyer fuarından ${FAIR.candidates} aday getirdi: ${rarityText(fair.candidates.slice(-FAIR.candidates))}. Şans garantisi sayacı ${FAIR.pity} ilerledi.`)
    }
  }
}
