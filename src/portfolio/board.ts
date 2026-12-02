/**
 * The work assignment board: who looks after which client.
 *
 * Unassigned clients are served from the shared weekly pool exactly as before. An assigned person gets a
 * private slice of the week's budget (their share of the nominal capacity); they spend it on their own
 * clients first, and whatever they do not use flows back into the pool the same week. A matching sector
 * specialty makes that work faster and safer; a mismatch only adds a little error risk.
 */
import { capacityOf, effectiveCapacity, employeeCapacity } from './capacity'
import { catalogEntry } from './catalog'
import { FOUNDER_CAPACITY, type Employee, type Portfolio, type PortfolioClient } from './model'
import { fallbackSpecialty, sectorSpecialty, type SpecialtyId } from './specialty'
import { TRAINING_CAPACITY } from '../shop'

export const FOUNDER_ID = 'founder'
export const MATCH_SPEED_PERCENT = 115 // a matched specialist finishes 15% more work per capacity point
export const MATCH_ERROR = 3 // error-risk points removed on a matched client
export const MISMATCH_ERROR = 1 // error-risk points added when someone works outside their sector

export interface BoardPerson {
  id: string // FOUNDER_ID or an employee id
  specialty: SpecialtyId
  nominal: number // monthly capacity before office-wide bonuses
}

export function clientSpecialty(clientId: string): SpecialtyId {
  return sectorSpecialty(catalogEntry(clientId)?.sector ?? '')
}

export function employeeSpecialty(employee: Pick<Employee, 'id' | 'specialty'>): SpecialtyId {
  return employee.specialty ?? fallbackSpecialty(employee.id)
}

/** The founder knows the sector of the very first client; older saves fall back to the first client still on the books. */
export function founderSpecialty(pf: Pick<Portfolio, 'founderSpecialty' | 'clients'>): SpecialtyId {
  return pf.founderSpecialty ?? (pf.clients[0] ? clientSpecialty(pf.clients[0].id) : 'food')
}

type BoardView = Pick<Portfolio, 'employees' | 'desks' | 'founderTrainings' | 'founderSpecialty' | 'clients' | 'assign'>

export function boardPeople(pf: BoardView): BoardPerson[] {
  return [
    { id: FOUNDER_ID, specialty: founderSpecialty(pf), nominal: FOUNDER_CAPACITY + TRAINING_CAPACITY * pf.founderTrainings },
    ...pf.employees.map((e) => ({ id: e.id, specialty: employeeSpecialty(e), nominal: employeeCapacity(pf, e) })),
  ]
}

/** Valid assignments only: the client is signed and the person is on the team. */
export function activeAssignments(pf: BoardView): Map<string, string> {
  const out = new Map<string, string>()
  if (!pf.assign) return out
  for (const client of pf.clients) {
    const who = pf.assign[client.id]
    if (who === FOUNDER_ID || (who !== undefined && pf.employees.some((e) => e.id === who))) out.set(client.id, who)
  }
  return out
}

/** Drops assignments whose client or person has left. Returns the same object when nothing changes. */
export function pruneBoard<T extends BoardView>(pf: T): T {
  if (!pf.assign) return pf
  const kept = activeAssignments(pf)
  if (kept.size === Object.keys(pf.assign).length) return pf
  return { ...pf, assign: Object.fromEntries(kept) }
}

export function isMatch(person: Pick<BoardPerson, 'specialty'>, clientId: string): boolean {
  return person.specialty === clientSpecialty(clientId)
}

/** A person's slice of `budget` points: their share of the office's nominal (pre-overtime) capacity. */
export function personShare(budget: number, nominal: number, total: number): number {
  return total > 0 ? Math.floor((budget * Math.min(nominal, total)) / total) : 0
}

type ShareView = Parameters<typeof capacityOf>[0] & BoardView

/**
 * What the shares are measured against: the nominal capacity, or the people's own sum when calendar and tea
 * cuts push the office total below it, so the slices never add up to more than the budget.
 */
export function shareBase(pf: ShareView, people: readonly BoardPerson[] = boardPeople(pf)): number {
  return Math.max(capacityOf({ ...pf, overtime: 0 }), people.reduce((sum, p) => sum + p.nominal, 0))
}

/** Work points a person delivers on a client from `left` capacity points, and the points it costs. */
export function personWork(left: number, remaining: number, matched: boolean): { work: number; cost: number } {
  if (!matched) {
    const work = Math.min(remaining, left)
    return { work, cost: work }
  }
  const work = Math.min(remaining, Math.floor((left * MATCH_SPEED_PERCENT) / 100))
  return { work, cost: Math.min(left, Math.ceil((work * 100) / MATCH_SPEED_PERCENT)) }
}

/** Capacity points a client takes from this person over the month. */
export function assignedCost(person: Pick<BoardPerson, 'specialty'>, client: Pick<PortfolioClient, 'id' | 'remaining' | 'settled'>): number {
  const points = client.settled ? 0 : client.remaining
  return isMatch(person, client.id) ? Math.ceil((points * 100) / MATCH_SPEED_PERCENT) : points
}

type CapacityView = Parameters<typeof effectiveCapacity>[0] & BoardView

/** Each person's monthly budget on the board and what their assigned clients use of it. */
export function boardLoads(pf: CapacityView): { person: BoardPerson; capacity: number; used: number; clients: string[] }[] {
  const people = boardPeople(pf)
  const total = shareBase(pf, people)
  const month = effectiveCapacity(pf)
  const assigned = activeAssignments(pf)
  return people.map((person) => {
    const clients = pf.clients.filter((c) => assigned.get(c.id) === person.id)
    return {
      person,
      capacity: personShare(month, person.nominal, total),
      used: clients.reduce((sum, c) => sum + assignedCost(person, c), 0),
      clients: clients.map((c) => c.id),
    }
  })
}

/** Error risk for one client: the team risk, moved a little by who is assigned to it. */
export function clientRisk(pf: BoardView, clientId: string, teamRisk: number): number {
  const who = activeAssignments(pf).get(clientId)
  if (who === undefined) return teamRisk
  const person = boardPeople(pf).find((p) => p.id === who)!
  return isMatch(person, clientId) ? Math.max(0, teamRisk - MATCH_ERROR) : Math.min(60, teamRisk + MISMATCH_ERROR)
}

/**
 * "Otomatik dağıt": every client goes to the matching specialist with the most room left, earliest pay day
 * and biggest file first. A client nobody matches stays in the shared pool. Someone may take one file bigger
 * than their room when they have nothing yet; the pool covers the rest.
 */
export function autoAssign(pf: CapacityView): Record<string, string> {
  const loads = boardLoads({ ...pf, assign: {} }).map((row) => ({ person: row.person, room: row.capacity }))
  const order = [...pf.clients]
    .filter((c) => !c.settled && c.remaining > 0)
    .sort((a, b) => catalogEntry(a.id)!.deadline - catalogEntry(b.id)!.deadline || b.remaining - a.remaining)
  const out: Record<string, string> = {}
  const busy = new Set<string>()
  for (const client of order) {
    const fits = loads
      .filter((row) => isMatch(row.person, client.id) && row.room > 0)
      .filter((row) => assignedCost(row.person, client) <= row.room || !busy.has(row.person.id))
      .sort((a, b) => b.room - a.room)[0]
    if (!fits) continue
    out[client.id] = fits.person.id
    fits.room -= assignedCost(fits.person, client)
    busy.add(fits.person.id)
  }
  return out
}
