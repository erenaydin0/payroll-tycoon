/**
 * Kaşe-paid people services (E1): the account half of src/game/peopleActions.ts. One step, atomic: time is processed up
 * to `now` when the clock runs, the price comes from the request (`peoplePrice`), the wallet must hold it (otherwise
 * game and wallet stay exactly as they were), the game takes the action with the amount, and only a game success debits
 * the wallet (SPEND reason 'service' under the item id the hiring screen shows, recruiting.ts `recruitView`).
 */
import { gameReducer, type GameState } from '../game'
import { peoplePrice, type PeopleRequest } from '../game/peopleActions'
import type { PaidPeopleAction } from '../game/state'
import { walletReducer, type Wallet } from './wallet'
import { kaseItem } from './prices'
import { installBuyer } from './accountReducer'
import '../game/castActions' // installs the cast services (castCore.ts) with the buyer that sends them

export type BuyPeopleAction = { type: 'BUY_PEOPLE'; request: PeopleRequest; now?: number; utcOffset?: number }

/** The price list row (prices.ts) each paid people action is sold under. */
export function peopleItemId(request: PeopleRequest): string {
  switch (request.type) {
    case 'REFRESH_CANDIDATES': return 'candidate-refresh'
    case 'REFERENCE_CHECK': return 'reference-check'
    case 'HEADHUNT': return request.minRarity === 'epic' ? 'headhunter-epic' : 'headhunter'
    case 'CREATE_EMPLOYEE': return `create:${request.request.rarity}`
    case 'SECOND_INTERN': return 'second-intern'
    case 'HIRE_TEKIR': return 'tekir'
    case 'CAREER_FAIR': return 'derya-fair'
    case 'CEM_NIGHT': return 'cem-night'
    case 'KOKSAL_ADVISOR': return 'koksal-advisor'
    case 'TEKIR_BREW': return 'tekir-brew'
    case 'TEKIR_CAT': return 'tekir-cat'
  }
}

/** Price-list rows bought on the Team screen with BUY_PEOPLE, not on the Kaşe shelf (kaseView.ts). */
export const isPeopleItem = (itemId: string): boolean =>
  ['candidate-refresh', 'reference-check', 'headhunter', 'headhunter-epic', 'second-intern', 'tekir', 'derya-fair', 'cem-night', 'koksal-advisor', 'tekir-brew', 'tekir-cat'].includes(itemId) || itemId.startsWith('create:')

/** The feedback code that means the game did the paid action. */
export const PEOPLE_SUCCESS: Record<PaidPeopleAction['type'], string> = {
  REFRESH_CANDIDATES: 'POOL_REFRESHED',
  REFERENCE_CHECK: 'REFERENCE_CHECKED',
  HEADHUNT: 'HEADHUNTED',
  CREATE_EMPLOYEE: 'EMPLOYEE_CREATED',
  SECOND_INTERN: 'SECOND_INTERN',
  HIRE_TEKIR: 'TEKIR_HIRED',
  CAREER_FAIR: 'CAREER_FAIR',
  CEM_NIGHT: 'NIGHT_CARE',
  KOKSAL_ADVISOR: 'ADVISOR_HIRED',
  TEKIR_BREW: 'BREW_SET',
  TEKIR_CAT: 'CAT_CAME',
}

export type PeopleOutcome =
  | { ok: true; game: GameState; wallet: Wallet; price: number }
  | { ok: false; game?: GameState; code: string; message: string } // `game` set when time moved or the game refused

export function buyPeople(game: GameState, wallet: Wallet, action: BuyPeopleAction): PeopleOutcome {
  const price = peoplePrice(action.request)
  if (!Number.isInteger(price) || price <= 0) return { ok: false, code: 'BAD_REQUEST', message: 'Böyle bir hizmet yok.' }
  const ticked = game.clock && action.now !== undefined ? gameReducer(game, { type: 'TICK', now: action.now, utcOffset: action.utcOffset }) : game
  const moved = ticked !== game ? { game: ticked } : {}
  if (!ticked.portfolio || ticked.phase !== 'week') return { ok: false, ...moved, code: 'INVALID_PHASE', message: 'İşe alım hafta içinde yapılır.' }
  // Tekir Abi, his brew and his cat are account unlocks: once bought they come to every later game without paying again.
  const itemId = peopleItemId(action.request)
  const unlock = kaseItem(itemId)?.kind === 'unlock'
  const owned = unlock && wallet.owned.includes(itemId)
  if (!owned && wallet.balance < price) return { ok: false, ...moved, code: 'NOT_ENOUGH_KASE', message: `Bu hizmet için ${price} Kaşe gerekiyor; ${wallet.balance} Kaşe var.` }
  const next = gameReducer(ticked, { ...action.request, kase: price } as PaidPeopleAction)
  if (next.feedback?.code !== PEOPLE_SUCCESS[action.request.type]) return { ok: false, game: next, code: next.feedback?.code ?? 'REFUSED', message: next.feedback?.message ?? 'Olmadı.' }
  if (owned) return { ok: true, game: next, wallet, price: 0 }
  const paid = walletReducer(wallet, { type: 'SPEND', reason: unlock ? 'unlock' : 'service', itemId, amount: price })
  if (!paid.ok) return { ok: false, ...moved, code: paid.refusal.code, message: paid.refusal.message }
  return { ok: true, game: next, wallet: paid.wallet, price }
}

// Installed into the account reducer on import (the hiring screens load this module lazily).
installBuyer('BUY_PEOPLE', buyPeople)
