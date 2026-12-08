/** Portfolio actions: the dispatch to the per-domain handlers and the bookkeeping after a client or person leaves. */
import { boardActions, type BoardAction } from './boardActions'
import { clientActions, type ClientAction } from './clientActions'
import { creditActions, type CreditAction } from './creditActions'
import { devActions, type DevAction } from './devActions'
import { shopActions, type ShopAction } from './shopActions'
import { spendingActions, type SpendingAction } from './spendingActions'
import { rejected, type GameState } from './state'
import { teamActions, type TeamAction } from './teamActions'
import { weekActions, type WeekAction } from './weekActions'
import { peopleActions, type PeopleAction } from './peopleActions'
import type { CastAction } from './castCore'
import { castActions } from './castActions'
import type { PaidPeopleAction, PaidSalesAction } from './state'
import { salesActions, type SalesAction } from './salesActions'
import { NO_PREPAYMENT_CASH, refundablePrepayment } from '../portfolio/prepayment'
import { tl } from './shared'
import { pruneBoard } from '../portfolio/board'
import { syncLeads } from '../portfolio/sales'
import type { Portfolio } from '../portfolio/model'

export type PortfolioAction = ClientAction | TeamAction | ShopAction | SpendingAction | CreditAction | DevAction | WeekAction | BoardAction | PeopleAction | PaidPeopleAction | CastAction | SalesAction | PaidSalesAction

export function portfolioReducer(state: GameState, action: PortfolioAction): GameState {
  const pf = state.portfolio
  if (!pf || state.phase !== 'week') {
    return rejected(state, 'INVALID_PHASE', 'Bu işlem şu anda yapılamaz. Önce mevcut adımı tamamla.')
  }

  // Decisions are open at any time (the clock never waits); their effects start with the week in progress.
  const next = route(state, pf, action)
  if (!next.portfolio || next.portfolio === pf) return next
  // F1: the lead book follows the offer list (a move to a new floor redraws the month's offers, they are not referrals).
  const pruned = withoutStaleEvent(pruneBoard(syncLeads(pf, next.portfolio, next.month, action.type !== 'UPGRADE_OFFICE')))
  if (next.phase !== 'week' || pruned.clients === pf.clients) return { ...next, portfolio: pruned }
  const currentClients = new Set(pruned.clients.map((client) => client.id))
  const departed = pf.clients.filter((client) => !currentClients.has(client.id))
  const other = departed.filter(({ id }) => !pruned.rivalDepartures?.includes(id))
  const portfolio = other.length > 0
    ? { ...pruned, otherDepartures: [...(pruned.otherDepartures ?? []), ...other.map(({ id }) => id)] }
    : pruned
  // Month-end handles its own refunds; this path covers departures during play.
  if (!pf.prepayments) return { ...next, portfolio }
  const prepayments = { ...portfolio.prepayments }
  let refund = 0
  for (const client of departed) {
    const amount = refundablePrepayment(pf, client.id)
    if (!amount) continue
    refund += amount
    prepayments[client.id] = { ...prepayments[client.id], remaining: 0 }
  }
  if (!refund) return { ...next, portfolio }
  const cash = next.cash - refund
  if (!Number.isSafeInteger(cash)) return rejected(state, 'AMOUNT_OVERFLOW', 'İade güvenli tutar sınırını aşıyor.')
  const movement = portfolio.prepaymentCash ?? NO_PREPAYMENT_CASH
  return {
    ...next, cash, portfolio: { ...portfolio, prepayments, prepaymentCash: { ...movement, refunded: movement.refunded + refund } },
    feedback: next.feedback && { ...next.feedback, message: `${next.feedback.message} Peşin ödeme iadesi: ${tl(refund)}.` },
  }
}

function route(state: GameState, pf: NonNullable<GameState['portfolio']>, action: PortfolioAction): GameState {
  switch (action.type) {
    case 'ACCEPT_OFFER':
    case 'OFFER_PREPAYMENT':
    case 'DROP_CLIENT':
    case 'NEGOTIATE':
    case 'RENEW_CONTRACT':
      return clientActions(state, pf, action)
    case 'OPEN_TABLE':
    case 'PLAY_CARD':
    case 'DECLINE_LEAD':
    case 'SUBMIT_TENDER':
    case 'FAIR_STAND':
    case 'SET_SALES':
    case 'PREP_FILE':
    case 'RECALL_LEAD':
    case 'FIND_LEAD':
    case 'KOKSAL_AGAIN':
      return salesActions(state, pf, action)
    case 'HIRE_BULK':
    case 'HIRE_EMPLOYEE':
    case 'FIRE_EMPLOYEE':
    case 'TRAIN':
    case 'PLAN_LEAVE':
    case 'SET_INSURANCE':
    case 'HIRE_STAFF':
    case 'DISMISS_STAFF':
    case 'SET_TEA':
    case 'SET_OVERTIME':
    case 'HAPPY_HOUR':
      return teamActions(state, pf, action)
    case 'UPGRADE_OFFICE':
    case 'SET_PROGRAM':
    case 'BUY_PERK':
    case 'BUY_PIECE':
    case 'BUY_COMPUTER':
    case 'COMPLETE_GEAR':
    case 'BUY_DECOR':
    case 'BUY_LATE':
      return shopActions(state, pf, action)
    case 'SET_BENEFIT':
    case 'BUY_CERTIFICATE':
    case 'SET_MARKETING':
    case 'BUY_DOCUMENT':
      return spendingActions(state, pf, action)
    case 'TAKE_LOAN':
    case 'REPAY_LOAN':
    case 'BUY_BUILDING':
    case 'SELL_BUILDING':
      return creditActions(state, pf, action)
    case 'HIRE_DEV':
    case 'FIRE_DEV':
    case 'START_PROGRAM':
    case 'START_MODULE':
    case 'OPEN_BRANCH':
    case 'SET_MANAGER':
    case 'FIX_BRANCH':
      return devActions(state, pf, action)
    case 'RESOLVE_EVENT':
    case 'WORK_WEEK':
      return weekActions(state, pf, action)
    case 'SET_DEPARTMENT':
    case 'ASSIGN_CLIENT':
    case 'AUTO_ASSIGN':
    case 'CLEAR_ASSIGN':
      return boardActions(state, pf, action)
    case 'READVERTISE':
    case 'REFRESH_CANDIDATES':
    case 'REFERENCE_CHECK':
    case 'HEADHUNT':
    case 'CREATE_EMPLOYEE':
    case 'SECOND_INTERN':
    case 'HIRE_TEKIR':
    case 'CAREER_FAIR':
      return peopleActions(state, pf, action)
    case 'CEM_NIGHT':
    case 'KOKSAL_ADVISOR':
    case 'TEKIR_BREW':
    case 'TEKIR_CAT':
    case 'PET_CAT':
      return castActions(state, pf, action)
  }
}

/** A waiting event card about someone who just left (a fired employee, a dropped client) is void. */
function withoutStaleEvent(pf: Portfolio): Portfolio {
  const ev = pf.event
  if (!ev) return pf
  const goneEmployee = ev.employeeId !== null && !pf.employees.some((e) => e.id === ev.employeeId)
  const goneClient = ev.id !== 'referral' && ev.clientId !== null && !pf.clients.some((c) => c.id === ev.clientId)
  return goneEmployee || goneClient ? { ...pf, event: null } : pf
}
