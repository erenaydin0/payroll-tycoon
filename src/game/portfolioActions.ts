/** Portfolio actions: the week-1-only rules and the dispatch to the per-domain handlers. */
import { boardActions, type BoardAction } from './boardActions'
import { clientActions, type ClientAction } from './clientActions'
import { devActions, type DevAction } from './devActions'
import { shopActions, type ShopAction } from './shopActions'
import { rejected, type GameState } from './state'
import { teamActions, type TeamAction } from './teamActions'
import { weekActions, type WeekAction } from './weekActions'
import { pruneBoard } from '../portfolio/board'

export type PortfolioAction = ClientAction | TeamAction | ShopAction | DevAction | WeekAction | BoardAction

/** Decisions that exist only in week 1 of a month: [rejection code, message when attempted later]. */
const MONTH_START_ONLY: Partial<Record<PortfolioAction['type'], readonly [string, string]>> = {
  ACCEPT_OFFER: ['OFFERS_CLOSED', 'Teklifler yalnızca ay başında kabul edilir.'],
  DROP_CLIENT: ['DROP_CLOSED', 'Sözleşme yalnızca ay başında sonlandırılır.'],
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
  BUY_PERK: ['SHOP_CLOSED', 'Yatırımlar yalnızca ay başında yapılır.'],
  BUY_DESK: ['SHOP_CLOSED', 'Masa yalnızca ay başında alınır.'],
  BUY_GEAR: ['SHOP_CLOSED', 'Ekipman yalnızca ay başında alınır.'],
  PLAN_LEAVE: ['LEAVE_CLOSED', 'İzinler ay başında planlanır.'],
  SET_INSURANCE: ['SHOP_CLOSED', 'Poliçe ay başında değiştirilebilir.'],
  TRAIN: ['SHOP_CLOSED', 'Eğitim yalnızca ay başında planlanır.'],
  BUY_DECOR: ['SHOP_CLOSED', 'Dekor yalnızca ay başında alınır.'],
  HIRE_TEKIN: ['SHOP_CLOSED', 'İşe alım yalnızca ay başında yapılır.'],
  SET_TEA: ['SHOP_CLOSED', 'Çay planı yalnızca ay başında yapılır.'],
  SET_OVERTIME: ['SHOP_CLOSED', 'Mesai planı ay başında yapılır.'],
  NEGOTIATE: ['NEGOTIATION_CLOSED', 'Zam pazarlığı yalnızca Ocak ayı başında yapılır.'],
  HAPPY_HOUR: ['SHOP_CLOSED', 'Happy Hour yalnızca ay başında ayarlanır.'],
  SET_DEPARTMENT: ['BOARD_CLOSED', 'Departman yöneticisi ay başında atanır.'],
  SWAP_SEATS: ['BOARD_CLOSED', 'Masa yerleri ay başında değiştirilir.'],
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
  // A client or person who left takes their board assignments with them.
  return next.portfolio && next.portfolio !== pf ? { ...next, portfolio: pruneBoard(next.portfolio) } : next
}

function route(state: GameState, pf: NonNullable<GameState['portfolio']>, action: PortfolioAction): GameState {
  switch (action.type) {
    case 'ACCEPT_OFFER':
    case 'DROP_CLIENT':
    case 'NEGOTIATE':
      return clientActions(state, pf, action)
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
    case 'BUY_PERK':
    case 'BUY_DESK':
    case 'BUY_GEAR':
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
    case 'SWAP_SEATS':
    case 'ASSIGN_CLIENT':
    case 'AUTO_ASSIGN':
    case 'CLEAR_ASSIGN':
      return boardActions(state, pf, action)
  }
}
