/** The work assignment board: who looks after which client this month. */
import { nameOf, portfolioUpdater } from './shared'
import { rejected, type GameAction, type GameState } from './state'
import { autoAssign } from '../portfolio/autoAssign'
import { FOUNDER_ID, boardOpen, canShare, clientSpecialty, manualAssignments } from '../portfolio/board'
import type { Portfolio } from '../portfolio/model'
import { catalogEntry } from '../portfolio/catalog'
import { isSpecialtyId } from '../portfolio/specialty'

export type BoardAction = Extract<GameAction, { type: 'PLAN_CLIENT_WEEK' | 'SET_DEPARTMENT' | 'SWAP_SEATS' | 'ASSIGN_CLIENT' | 'AUTO_ASSIGN' | 'CLEAR_ASSIGN' }>

export function boardActions(state: GameState, pf: Portfolio, action: BoardAction): GameState {
  const update = portfolioUpdater(state)
  if (action.type !== 'CLEAR_ASSIGN' && action.type !== 'PLAN_CLIENT_WEEK' && !boardOpen(pf)) return rejected(state, 'BOARD_LOCKED', 'İş dağıtımı için ekipte en az bir çalışan olmalı.')
  switch (action.type) {
    case 'PLAN_CLIENT_WEEK': {
      const client = pf.clients.find((c) => c.id === action.clientId)
      if (!client) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde değil.')
      const deadline = catalogEntry(client.id)!.deadline
      if (!Number.isInteger(action.week) || action.week < 1 || action.week > deadline) return rejected(state, 'BAD_WEEK', 'İş, teslim haftasından sonraya planlanamaz.')
      const clients = pf.clients.map((c) => c.id === client.id ? { ...c, plannedWeek: action.week } : c)
      return update({ ...pf, clients }, 'info', 'WEEK_PLANNED', `${nameOf(client.id)} · başlangıç ${action.week}. hafta.`)
    }

    case 'SET_DEPARTMENT': {
      if (pf.level !== 5 || !isSpecialtyId(action.specialty)) return rejected(state, 'DEPARTMENT_LOCKED', 'Departmanlar Genel Merkez’de açılır.')
      const departments = { ...pf.departments }
      if (action.managerId === null) delete departments[action.specialty]
      else {
        if (!pf.employees.some((e) => e.id === action.managerId && e.level >= 3)) return rejected(state, 'NEEDS_SENIOR', 'Yönetici en az Kıdemli olmalı.')
        if (Object.entries(departments).some(([key, id]) => key !== action.specialty && id === action.managerId)) return rejected(state, 'MANAGER_BUSY', 'Bir çalışan bir departmanı yönetebilir.')
        departments[action.specialty] = action.managerId
      }
      return update({ ...pf, departments }, 'info', 'DEPARTMENT_SET', 'Departman planı güncellendi.')
    }

    case 'SWAP_SEATS': {
      const a = pf.employees.findIndex((e) => e.id === action.personId)
      const b = pf.employees.findIndex((e) => e.id === action.otherId)
      if (a < 0 || b < 0 || a === b) return rejected(state, 'UNKNOWN_EMPLOYEE', 'İki farklı çalışan seç.')
      const employees = [...pf.employees]
      ;[employees[a], employees[b]] = [employees[b], employees[a]]
      return update({ ...pf, employees }, 'info', 'SEATS_SWAPPED', 'Masa yerleri değiştirildi.')
    }

    case 'ASSIGN_CLIENT': {
      const client = pf.clients.find((c) => c.id === action.clientId)
      if (!client) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde değil.')
      const next = manualAssignments(pf)
      if (action.personId === null) {
        delete next[action.clientId]
        const destination = pf.departments?.[clientSpecialty(action.clientId)] ? 'departmana' : 'ortak havuza'
        return update({ ...pf, assign: next }, 'info', 'ASSIGNED', `${nameOf(action.clientId)} ${destination} döndü.`)
      }
      const person = action.personId === FOUNDER_ID ? null : pf.employees.find((e) => e.id === action.personId)
      if (action.personId !== FOUNDER_ID && !person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      const partner = action.partnerId
      if (partner !== undefined && (!canShare(client) || partner === action.personId || (partner !== FOUNDER_ID && !pf.employees.some((e) => e.id === partner)))) {
        return rejected(state, 'BAD_PARTNER', '50+ puanlık dosya için ekipten iki farklı kişi seç.')
      }
      next[action.clientId] = partner === undefined ? action.personId : [action.personId, partner]
      return update({ ...pf, assign: next }, 'info', 'ASSIGNED', partner ? `${nameOf(action.clientId)} iki kişiye paylaştırıldı.` : `${nameOf(action.clientId)} artık ${person ? person.name : 'sende'}.`)
    }

    case 'AUTO_ASSIGN': {
      const assign = autoAssign(pf)
      const count = Object.keys(assign).length
      return update(
        { ...pf, assign },
        'info',
        'AUTO_ASSIGNED',
        count > 0 ? `${count} müşteri uzmanında; kalanlar ortak havuzda.` : 'Uzmanlığa uyan boş yer yok; tüm işler ortak havuzda.',
      )
    }

    case 'CLEAR_ASSIGN':
      return update({ ...pf, assign: {} }, 'info', 'ASSIGN_CLEARED', 'Kişi atamaları temizlendi.')
  }
}
