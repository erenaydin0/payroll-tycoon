/**
 * Kaşe-paid sales services (F1): the account half of src/game/salesActions.ts (prices in salesCore.ts), built like paidPeople.ts. One step,
 * atomic: time is processed up to `now` when the clock runs, the price comes from the request (`salesPrice`), the
 * wallet must hold it, the game takes the action with the amount, and only a game success debits the wallet (SPEND
 * reason 'service' under the price-list row of the service).
 */
import { gameReducer, type GameState } from '../game'
import { salesPrice, type SalesRequest } from '../game/salesCore'
import type { PaidSalesAction } from '../game/state'
import { walletReducer, type Wallet } from './wallet'
import { installBuyer } from './accountReducer'

export type { SalesRequest }
export type BuySalesAction = { type: 'BUY_SALES'; request: SalesRequest; now?: number; utcOffset?: number }

/** The price list row (prices.ts) each paid sales action is sold under. */
export function salesItemId(request: SalesRequest): string {
  switch (request.type) {
    case 'PREP_FILE': return 'prep-file'
    case 'RECALL_LEAD': return 'elif-reminder'
    case 'FIND_LEAD': return 'new-lead'
    case 'KOKSAL_AGAIN': return 'koksal-table'
  }
}

/** Price-list rows bought on the sales screens with BUY_SALES, not on the Kaşe shelf. */
export const isSalesItem = (itemId: string): boolean => ['prep-file', 'elif-reminder', 'new-lead', 'koksal-table'].includes(itemId)

/** The feedback code that means the game did the paid action. */
export const SALES_SUCCESS: Record<PaidSalesAction['type'], string> = {
  PREP_FILE: 'PREP_FILE',
  RECALL_LEAD: 'LEAD_RECALLED',
  FIND_LEAD: 'LEAD_FOUND',
  KOKSAL_AGAIN: 'KOKSAL_AGAIN',
}

export type SalesOutcome =
  | { ok: true; game: GameState; wallet: Wallet; price: number }
  | { ok: false; game?: GameState; code: string; message: string }

export function buySales(game: GameState, wallet: Wallet, action: BuySalesAction): SalesOutcome {
  const price = salesPrice(action.request)
  if (!Number.isInteger(price) || price <= 0) return { ok: false, code: 'BAD_REQUEST', message: 'Böyle bir hizmet yok.' }
  const ticked = game.clock && action.now !== undefined ? gameReducer(game, { type: 'TICK', now: action.now, utcOffset: action.utcOffset }) : game
  const moved = ticked !== game ? { game: ticked } : {}
  if (!ticked.portfolio || ticked.phase !== 'week') return { ok: false, ...moved, code: 'INVALID_PHASE', message: 'Satış hizmetleri hafta içinde alınır.' }
  if (wallet.balance < price) return { ok: false, ...moved, code: 'NOT_ENOUGH_KASE', message: `Bu hizmet için ${price} Kaşe gerekiyor; ${wallet.balance} Kaşe var.` }
  const next = gameReducer(ticked, { ...action.request, kase: price } as PaidSalesAction)
  if (next.feedback?.code !== SALES_SUCCESS[action.request.type]) return { ok: false, game: next, code: next.feedback?.code ?? 'REFUSED', message: next.feedback?.message ?? 'Olmadı.' }
  const paid = walletReducer(wallet, { type: 'SPEND', reason: 'service', itemId: salesItemId(action.request), amount: price })
  if (!paid.ok) return { ok: false, ...moved, code: paid.refusal.code, message: paid.refusal.message }
  return { ok: true, game: next, wallet: paid.wallet, price }
}

installBuyer('BUY_SALES', buySales)
