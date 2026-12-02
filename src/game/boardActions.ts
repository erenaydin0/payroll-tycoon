/** The work assignment board: who looks after which client this month. */
import { nameOf, portfolioUpdater } from './shared'
import { rejected, type GameAction, type GameState } from './state'
import { autoAssign } from '../portfolio/autoAssign'
import { FOUNDER_ID, activeAssignments, boardOpen } from '../portfolio/board'
import type { Portfolio } from '../portfolio/model'

export type BoardAction = Extract<GameAction, { type: 'ASSIGN_CLIENT' | 'AUTO_ASSIGN' | 'CLEAR_ASSIGN' }>

export function boardActions(state: GameState, pf: Portfolio, action: BoardAction): GameState {
  const update = portfolioUpdater(state)
  if (action.type !== 'CLEAR_ASSIGN' && !boardOpen(pf)) return rejected(state, 'BOARD_LOCKED', 'İş dağıtımı için ekipte en az bir çalışan olmalı.')
  switch (action.type) {
    case 'ASSIGN_CLIENT': {
      if (!pf.clients.some((c) => c.id === action.clientId)) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde değil.')
      const next = Object.fromEntries(activeAssignments(pf))
      if (action.personId === null) {
        delete next[action.clientId]
        return update({ ...pf, assign: next }, 'info', 'ASSIGNED', `${nameOf(action.clientId)} ortak havuza döndü.`)
      }
      const person = action.personId === FOUNDER_ID ? null : pf.employees.find((e) => e.id === action.personId)
      if (action.personId !== FOUNDER_ID && !person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      next[action.clientId] = action.personId
      return update({ ...pf, assign: next }, 'info', 'ASSIGNED', `${nameOf(action.clientId)} artık ${person ? person.name : 'sende'}.`)
    }

    case 'AUTO_ASSIGN': {
      const assign = autoAssign(pf)
      const count = Object.keys(assign).length
      return update(
        { ...pf, assign },
        'info',
        'AUTO_ASSIGNED',
        count > 0 ? `${count} müşteri uzmanına verildi; kalanlar ortak havuzda.` : 'Uzmanlığa uyan boş yer yok; tüm işler ortak havuzda.',
      )
    }

    case 'CLEAR_ASSIGN':
      return update({ ...pf, assign: {} }, 'info', 'ASSIGN_CLEARED', 'Dağıtım temizlendi: tüm işler ortak havuzda.')
  }
}
