/**
 * The startup half of the sales actions (F1): what the standing orders and the offers list need — the sealed tender
 * with the default envelope, signing a new contract, the Kaşe prices — and the hook the table half plugs into.
 *
 * The table half (src/game/salesActions.ts: the negotiation table, declining a lead, the fair stand, the sales
 * department, the Kaşe services, the second chance) is only ever sent from the sales screens, which load it lazily,
 * and from the bot. It installs itself on import (`installSalesTable`), so the main chunk carries none of it. A table
 * action sent before that module loaded is refused with `SALES_LOADING` and changes nothing; once it is installed the
 * result depends only on the state and the action, as everywhere else.
 */
import { priceIndex } from '../inflation'
import { catalogEntry, clientFee, newClient } from '../portfolio/catalog'
import { coolingOff, type Portfolio, type PortfolioClient } from '../portfolio/model'
import { dealRaise } from '../portfolio/negotiation'
import { SALES_KASE, bidPercent, countWin, leadOf, tenderResult, tidySales, validBid, type Bid, type SalesState } from '../portfolio/sales'
import { restoreRivalFirms } from '../rivals'
import { nameOf, portfolioUpdater } from './shared'
import { rejected, safeAdd, type GameAction, type GameState, type PaidSalesAction } from './state'

/** A paid sales action as a screen asks for it (the account reducer adds the `kase` it took). */
export type SalesRequest = PaidSalesAction extends infer A ? (A extends PaidSalesAction ? Omit<A, 'kase'> : never) : never

export type SalesAction = Extract<GameAction, { type: 'OPEN_TABLE' | 'PLAY_CARD' | 'DECLINE_LEAD' | 'SUBMIT_TENDER' | 'FAIR_STAND' | 'SET_SALES' }>
export type TableAction = Exclude<SalesAction, { type: 'SUBMIT_TENDER' }> | PaidSalesAction

export const withSales = (pf: Portfolio, sales: SalesState): Portfolio => ({ ...pf, sales: tidySales(sales) })

/** Why a lead cannot go to the table or be signed now ('' when it can). */
export function leadClosed(pf: Portfolio, month: number, id: string): string {
  const entry = catalogEntry(id)
  if (!entry || !pf.offerIds.includes(id) || coolingOff(pf, month).has(id)) return 'Bu fırsat artık açık değil.'
  if (entry.deadline < pf.week) return `${entry.name} için bu ayın ödeme günü geçti.`
  return ''
}

/** A new contract from the table or a tender: the deal's real raise, the talk's satisfaction change, the free month. */
export function signNew(state: GameState, pf: Portfolio, id: string, percent: number, loyalty: number, freeMonth: boolean): { pf: Portfolio; free: number } | GameState {
  const entry = catalogEntry(id)!
  const base = newClient(entry, state.month, pf.founderArchetype === 'sales', priceIndex(pf.seed, state.month))
  const client: PortfolioClient = { ...base, raise: dealRaise(percent), loyalty: Math.max(0, Math.min(100, base.loyalty + loyalty)) }
  const free = freeMonth ? clientFee(client) : 0
  const eventNet = safeAdd(pf.eventNet, -free)
  if (eventNet === null) return rejected(state, 'AMOUNT_OVERFLOW', 'İndirim güvenli tutar sınırını aşıyor.')
  const leads = { ...pf.sales?.leads }
  delete leads[id]
  return { pf: { ...pf, eventNet, clients: [...pf.clients, client], offerIds: pf.offerIds.filter((item) => item !== id), sales: tidySales({ ...pf.sales, leads, table: undefined }) }, free }
}

/** The sealed tender: the envelopes open at once; a loss sends the client to the winning rival. */
export function submitTender(state: GameState, pf: Portfolio, id: string, bid: Bid): GameState {
  const month = state.month
  const closed = leadClosed(pf, month, id)
  if (closed) return rejected(state, 'UNKNOWN_OFFER', closed)
  if (leadOf(pf, id, month).kind !== 'tender') return rejected(state, 'NOT_A_TENDER', `${nameOf(id)} ihaleye çıkmadı.`)
  if (!validBid(bid)) return rejected(state, 'BAD_BID', 'Geçersiz teklif zarfı.')
  const report = tenderResult(pf, month, id, bid)
  const update = portfolioUpdater(state)
  if (report.won) {
    const percent = bidPercent(bid)
    const signed = signNew(state, pf, id, percent, 0, false)
    if ('phase' in signed) return signed
    const sales = countWin({ ...signed.pf.sales, tender: report }, 'tender', ...(percent >= 100 ? ['atList' as const] : []))
    return update(withSales(signed.pf, sales), 'success', 'TENDER_WON', `Zarflar açıldı: ${nameOf(id)} ihalesini ${report.ours}–${report.best} kazandın.`)
  }
  const leads = { ...pf.sales?.leads }
  delete leads[id]
  const firms = restoreRivalFirms(pf.late, pf.seed, month, pf.rivalOfferMonth)
  const winner = report.winner!
  const late = { ...pf.late, firms: { ...firms, [winner]: { ...firms[winner], clients: firms[winner].clients + 1 } } }
  const sales = countWin({ ...pf.sales, leads, tender: report }, 'tenderLost')
  return update(withSales({ ...pf, late, offerIds: pf.offerIds.filter((item) => item !== id) }, sales), 'warning', 'TENDER_LOST', `Zarflar açıldı: ${nameOf(id)} ihalesi ${report.best}–${report.ours} kaybedildi.`)
}

/** The Kaşe price of a paid sales service (SALES_KASE). */
export function salesPrice(action: SalesRequest): number {
  switch (action.type) {
    case 'PREP_FILE': return SALES_KASE.prep
    case 'RECALL_LEAD': return SALES_KASE.recall
    case 'FIND_LEAD': return SALES_KASE.search
    case 'KOKSAL_AGAIN': return SALES_KASE.koksal
  }
}

// ---------------------------------------------------------------- the table half, installed by salesActions.ts

export interface SalesTable {
  step: (state: GameState, pf: Portfolio, action: TableAction) => GameState
  secondChance: (state: GameState) => GameState
}

let table: SalesTable | null = null

export function installSalesTable(half: SalesTable): void {
  table = half
}

const loading = (state: GameState) => rejected(state, 'SALES_LOADING', 'Satış masası hazırlanıyor; birazdan yeniden dene.')

/** Every sales action: the tender here, the rest through the table half. */
export function salesActions(state: GameState, pf: Portfolio, action: SalesAction | PaidSalesAction): GameState {
  if (action.type === 'SUBMIT_TENDER') return submitTender(state, pf, action.id, { price: action.price, guarantee: action.guarantee, extras: action.extras })
  return table ? table.step(state, pf, action) : loading(state)
}

/** The second chance (rewarded ad, clockActions.ts). */
export const secondChance = (state: GameState): GameState => table ? table.secondChance(state) : loading(state)
