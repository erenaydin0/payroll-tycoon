/** Portfolio actions: the week-1-only rules and the dispatch to the per-domain handlers. */
import { boardActions, type BoardAction } from './boardActions'
import { clientActions, type ClientAction } from './clientActions'
import { devActions, type DevAction } from './devActions'
import { shopActions, type ShopAction } from './shopActions'
import { rejected, type GameState } from './state'
import { teamActions, type TeamAction } from './teamActions'
import { weekActions, type WeekAction } from './weekActions'
import { NO_PREPAYMENT_CASH, refundablePrepayment } from '../portfolio/prepayment'
import { tl } from './shared'
import { pruneBoard } from '../portfolio/board'

export type PortfolioAction = ClientAction | TeamAction | ShopAction | DevAction | WeekAction | BoardAction

/** Decisions that exist only in week 1 of a month: [rejection code, message when attempted later]. */
const MONTH_START_ONLY: Partial<Record<PortfolioAction['type'], readonly [string, string]>> = {
  ACCEPT_OFFER: ['OFFERS_CLOSED', 'Teklifler yalnızca ay başında kabul edilir.'],
  OFFER_PREPAYMENT: ['PREPAYMENT_CLOSED', 'Peşin ödeme teklifi ay başında yapılır.'],
  DROP_CLIENT: ['DROP_CLOSED', 'Sözleşme yalnızca ay başında sonlandırılır.'],
  HIRE_BULK: ['HIRE_CLOSED', 'İşe alım yalnızca ay başında yapılır.'],
  HIRE_EMPLOYEE: ['HIRE_CLOSED', 'İşe alım yalnızca ay başında yapılır.'],
  FIRE_EMPLOYEE: ['FIRE_CLOSED', 'İşten çıkarma yalnızca ay başında yapılır.'],
  UPGRADE_OFFICE: ['MOVE_CLOSED', 'Taşınma yalnızca ay başında yapılır.'],
  HIRE_DEV: ['HIRE_CLOSED', 'İşe alım yalnızca ay başında yapılır.'],
  FIRE_DEV: ['FIRE_CLOSED', 'İşten çıkarma yalnızca ay başında yapılır.'],
  START_PROGRAM: ['SHOP_CLOSED', 'Proje yalnızca ay başında başlatılır.'],
  START_MODULE: ['SHOP_CLOSED', 'Proje yalnızca ay başında başlatılır.'],
  OPEN_BRANCH: ['SHOP_CLOSED', 'Şube yalnızca ay başında açılır.'],
  SET_MANAGER: ['HIRE_CLOSED', 'Müdür değişikliği yalnızca ay başında yapılır.'],
  FIX_BRANCH: ['SHOP_CLOSED', 'Şube sorunları yalnızca ay başında çözülür.'],
  BUY_LATE: ['SHOP_CLOSED', 'Bu harcamalar yalnızca ay başında yapılır.'],
  SET_PROGRAM: ['SHOP_CLOSED', 'Abonelik yalnızca ay başında değiştirilir.'],
  BUY_PERK: ['SHOP_CLOSED', 'Yatırımlar yalnızca ay başında yapılır.'],
  BUY_PIECE: ['SHOP_CLOSED', 'Ekipman yalnızca ay başında alınır.'],
  BUY_COMPUTER: ['SHOP_CLOSED', 'Ekipman yalnızca ay başında alınır.'],
  COMPLETE_GEAR: ['SHOP_CLOSED', 'Ekipman yalnızca ay başında alınır.'],
  PLAN_LEAVE: ['LEAVE_CLOSED', 'İzinler ay başında planlanır.'],
  SET_INSURANCE: ['SHOP_CLOSED', 'Poliçe ay başında değiştirilebilir.'],
  TRAIN: ['SHOP_CLOSED', 'Eğitim yalnızca ay başında planlanır.'],
  BUY_DECOR: ['SHOP_CLOSED', 'Dekor yalnızca ay başında alınır.'],
  HIRE_TEKIN: ['SHOP_CLOSED', 'İşe alım yalnızca ay başında yapılır.'],
  SET_TEA: ['SHOP_CLOSED', 'Çay planı yalnızca ay başında yapılır.'],
  SET_OVERTIME: ['SHOP_CLOSED', 'Mesai planı ay başında yapılır.'],
  NEGOTIATE: ['NEGOTIATION_CLOSED', 'Zam pazarlığı yalnızca Ocak ayı başında yapılır.'],
  RENEW_CONTRACT: ['RENEWAL_CLOSED', 'Sözleşme yenileme kararı yalnızca ay başında alınır.'],
  HAPPY_HOUR: ['SHOP_CLOSED', 'Happy Hour yalnızca ay başında ayarlanır.'],
  SET_DEPARTMENT: ['BOARD_CLOSED', 'Departman yöneticisi ay başında atanır.'],
  ASSIGN_CLIENT: ['BOARD_CLOSED', 'İş dağıtımı yalnızca ay başında yapılır.'],
  AUTO_ASSIGN: ['BOARD_CLOSED', 'İş dağıtımı yalnızca ay başında yapılır.'],
  CLEAR_ASSIGN: ['BOARD_CLOSED', 'İş dağıtımı yalnızca ay başında yapılır.'],
}

export function portfolioReducer(state: GameState, action: PortfolioAction): GameState {
  const pf = state.portfolio
  if (!pf || state.phase !== 'week') {
    return rejected(state, 'INVALID_PHASE', 'Bu işlem şu anda yapılamaz. Önce mevcut adımı tamamla.')
  }

  const monthStartOnly = MONTH_START_ONLY[action.type]
  if (monthStartOnly) {
    if (pf.week !== 1) return rejected(state, monthStartOnly[0], monthStartOnly[1])
    // The month-start agenda card comes first: no decision while it is waiting for an answer.
    if (pf.event) return rejected(state, 'EVENT_PENDING', 'Önce olay kartını yanıtla.')
  }

  const next = route(state, pf, action)
  if (!next.portfolio || next.portfolio === pf) return next
  const pruned = pruneBoard(next.portfolio)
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
    case 'HIRE_BULK':
    case 'HIRE_EMPLOYEE':
    case 'FIRE_EMPLOYEE':
    case 'TRAIN':
    case 'PLAN_LEAVE':
    case 'SET_INSURANCE':
    case 'HIRE_TEKIN':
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
  }
}
