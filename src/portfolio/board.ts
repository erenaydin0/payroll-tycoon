import { roundSb } from '../economy'
/**
 * The work assignment board: who looks after which client.
 *
 * Unassigned clients are served from the shared weekly pool exactly as before. An assigned person gets a
 * private slice of the week's budget (their share of the nominal capacity); they spend it on their own
 * clients first, and whatever they do not use flows back into the pool the same week. A matching sector
 * specialty makes that work faster and safer; a mismatch only adds a little error risk.
 */
import { capacityOf, effectiveCapacity, employeeCapacity, founderGearedCapacity } from './capacity'
import { catalogEntry, clientWorkload } from './catalog'
import { GOKSEL_HOLDING_ERROR, type Employee, type Portfolio, type PortfolioClient } from './model'
import { fallbackSpecialty, sectorSpecialty, type SpecialtyId } from './specialty'
import { hasTalent } from '../crew'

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

type BoardView = Pick<Portfolio, 'founderGear' | 'seed' | 'history' | 'employees' | 'program' | 'dev' | 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'founderSpecialty' | 'clients' | 'assign' | 'departments' | 'level'>

export function boardPeople(pf: BoardView): BoardPerson[] {
  return [
    { id: FOUNDER_ID, specialty: founderSpecialty(pf), nominal: founderGearedCapacity(pf) },
    ...pf.employees.map((e) => ({ id: e.id, specialty: employeeSpecialty(e), nominal: employeeCapacity(pf, e) })),
  ]
}

/** The board needs a team: with nobody but the founder there is nothing to distribute. */
export function boardOpen(pf: Pick<Portfolio, 'employees'>): boolean {
  return pf.employees.length > 0
}

export const JOINT_WORKLOAD = 50

export function canShare(client: PortfolioClient): boolean {
  return clientWorkload(client) >= JOINT_WORKLOAD
}

export function manualAssignments(pf: BoardView): NonNullable<Portfolio['assign']> {
  if (!boardOpen(pf)) return {}
  const valid = new Set([FOUNDER_ID, ...pf.employees.map((e) => e.id)])
  const kept: NonNullable<Portfolio['assign']> = {}
  for (const client of pf.clients) {
    const raw = pf.assign?.[client.id]
    const owners = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter((id) => valid.has(id))
    if (owners.length === 2) kept[client.id] = [owners[0], owners[1]]
    else if (owners.length === 1) kept[client.id] = owners[0]
  }
  return kept
}

/** Direct assignments take precedence. A department manager delegates to specialists with the lightest load. */
export function assignmentTeams(pf: BoardView): Map<string, string[]> {
  const assigned = new Map(Object.entries(manualAssignments(pf)).map(([id, who]) => [id, Array.isArray(who) ? who : [who]]))
  if (pf.level < 5 || !pf.departments || !boardOpen(pf)) return assigned
  const loads = new Map(pf.employees.map((e) => [e.id, 0]))
  const order = [...pf.clients].sort((a, b) => catalogEntry(a.id)!.deadline - catalogEntry(b.id)!.deadline || clientWorkload(b) - clientWorkload(a))
  for (const client of order) {
    const owners = assigned.get(client.id)
    if (owners) for (const id of owners) loads.set(id, (loads.get(id) ?? 0) + clientWorkload(client) / owners.length)
  }
  for (const client of order) {
    if (assigned.has(client.id)) continue
    const specialty = clientSpecialty(client.id)
    const manager = pf.departments[specialty]
    if (!manager) continue
    const team = pf.employees.filter((e) => e.id === manager || (employeeSpecialty(e) === specialty && !Object.values(pf.departments!).includes(e.id)))
    team.sort((a, b) => (loads.get(a.id) ?? 0) / a.capacity - (loads.get(b.id) ?? 0) / b.capacity)
    const owners = team.slice(0, canShare(client) ? 2 : 1).map((e) => e.id)
    if (!owners.length) continue
    assigned.set(client.id, owners)
    for (const id of owners) loads.set(id, (loads.get(id) ?? 0) + clientWorkload(client) / owners.length)
  }
  return assigned
}

export function activeAssignments(pf: BoardView): Map<string, string> {
  return new Map([...assignmentTeams(pf)].map(([id, owners]) => [id, owners[0]]))
}

export function pruneBoard<T extends BoardView>(pf: T): T {
  const assign = manualAssignments(pf)
  const departments = pf.departments && Object.fromEntries(
    Object.entries(pf.departments).filter(([, id]) => pf.employees.some((e) => e.id === id && e.level >= 3)),
  )
  return {
    ...pf,
    ...(pf.assign && { assign }),
    ...(departments && { departments }),
  }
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

export function assignedPoints(owners: readonly string[], personId: string, points: number): number {
  if (owners.length === 1) return points
  const primary = Math.ceil(Math.round(points * 100) / 2) / 100
  return owners[0] === personId ? primary : roundSb(points - primary)
}

export type CapacityView = Parameters<typeof effectiveCapacity>[0] & BoardView

/** Each person's monthly budget on the board and what their assigned clients use of it. */
export function boardLoads(pf: CapacityView): { person: BoardPerson; capacity: number; used: number; clients: string[] }[] {
  const people = boardPeople(pf)
  const total = shareBase(pf, people)
  const month = effectiveCapacity(pf)
  const assigned = assignmentTeams(pf)
  return people.map((person) => {
    const clients = pf.clients.filter((c) => assigned.get(c.id)?.includes(person.id))
    return {
      person,
      capacity: personShare(month, person.nominal, total),
      used: clients.reduce((sum, c) => sum + assignedCost(person, { ...c, remaining: assignedPoints(assigned.get(c.id)!, person.id, c.remaining) }), 0),
      clients: clients.map((c) => c.id),
    }
  })
}

/** Error risk for one client: the team risk, moved a little by who is assigned to it. */
export function clientRisk(pf: BoardView & { goksel?: boolean }, clientId: string, teamRisk: number, teams = assignmentTeams(pf)): number {
  const owners = teams.get(clientId)
  const adjusted = owners ? (boardPeople(pf).some((p) => owners.includes(p.id) && isMatch(p, clientId)) ? -MATCH_ERROR : MISMATCH_ERROR) : 0
  const shield = pf.goksel && catalogEntry(clientId)?.sector === 'Holding' ? GOKSEL_HOLDING_ERROR : 0
  return Math.min(60, Math.max(0, teamRisk + adjusted - shield))
}

export function clientTalentBonus(pf: BoardView, clientId: string, teams = assignmentTeams(pf)): number {
  const owners = teams.get(clientId)
  const trained = owners?.map((id) => id === FOUNDER_ID ? pf.founderCourses?.relations ?? 0 : pf.employees.find((e) => e.id === id)?.courses?.relations ?? 0) ?? []
  const talent = pf.employees.some((e) => owners?.includes(e.id) && hasTalent(e, 'client')) ? 1 : 0
  return talent + 2 * Math.max(0, ...trained)
}
