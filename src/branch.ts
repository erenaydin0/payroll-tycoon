/**
 * Payroll Tycoon - the branch office (level 5): a second payroll office in another city, run by a manager.
 * The player does not play its weeks: they pick the city and the manager, and each month a result is booked.
 * Money is integer kuruş.
 */

import { MINIMUM_WAGE, employerCost, grossSalary, minimumWage } from './economy'
import { INDEX_BASE, priced } from './inflation'

export const CITY_IDS = ['izmir', 'ankara', 'bursa', 'antalya', 'gaziantep'] as const
export type CityId = (typeof CITY_IDS)[number]

export interface City {
  label: string
  cap: number // the most clients the branch can serve there
  fee: number // monthly income per client
  rent: number // monthly office rent
  blurb: string
  seasonal?: boolean // tourism cities earn more in summer
}

export const CITIES: Record<CityId, City> = {
  izmir: { label: 'İzmir', cap: 12, fee: 14_500_000, rent: 30_000_000, blurb: 'Dengeli bir pazar: ihracatçı firmalar ve limana bağlı işler.' },
  ankara: { label: 'Ankara', cap: 14, fee: 13_800_000, rent: 35_000_000, blurb: 'Kamuya yakın, kalabalık bir pazar; kira yüksek.' },
  bursa: { label: 'Bursa', cap: 10, fee: 14_900_000, rent: 24_000_000, blurb: 'Sanayi şehri; küçük ama ucuz ve oturaklı bir başlangıç.' },
  antalya: { label: 'Antalya', cap: 12, fee: 15_500_000, rent: 40_000_000, blurb: 'Oteller ve turizm: yazın gelir artar, kışın düşer.', seasonal: true },
  gaziantep: { label: 'Gaziantep', cap: 14, fee: 12_900_000, rent: 20_000_000, blurb: 'Geniş bir esnaf ve gıda pazarı; ücretler düşük, kira ucuz.' },
}

export const BRANCH_COST = 1_800_000_000 // opening the office
export const BRANCH_MIN_REPUTATION = 80
/** Monthly staff cost per client served: one specialist with employer contributions. */
export const branchStaffCost = (wage = MINIMUM_WAGE): number => employerCost(grossSalary(2, 0, wage))
export const BRANCH_STAFF_COST = branchStaffCost()
export const BRANCH_START_CLIENTS = 2
export const MANAGER_MAX_LEVEL = 5
export const MANAGER_TITLES = ['', 'Şube sorumlusu', 'Şube uzmanı', 'Şube müdürü', 'Bölge müdürü', 'Genel müdür yardımcısı'] as const
/** Manager pay by level, in multiples of the minimum wage. */
export const MANAGER_PAY = [0, 2, 2.8, 3.6, 4.4, 5.5] as const

export type ProblemId = 'staff' | 'complaint' | 'audit'
export const PROBLEMS: Record<ProblemId, { label: string; blurb: string; cost: number }> = {
  staff: { label: 'Personel krizi', blurb: 'Şubede iki kişi aynı hafta ayrıldı, işler aksıyor.', cost: 17_500_000 },
  complaint: { label: 'Müşteri şikâyeti', blurb: 'Şubenin büyük bir müşterisi hatalı bordrodan şikâyetçi.', cost: 13_000_000 },
  audit: { label: 'Denetim notu', blurb: 'Bir kurum şubenin evraklarında eksik buldu.', cost: 22_000_000 },
}
const PROBLEM_IDS = Object.keys(PROBLEMS) as ProblemId[]
export const PROBLEM_HEALTH_LOSS = 8 // health lost each month a problem stays open
export const BRANCH_LOSS_HEALTH = 35 // below this quality the branch loses a client a month

export interface Manager { id: string; name: string; level: number; tenure: number }
export interface Branch {
  city: CityId
  manager: Manager
  clients: number
  health: number // 0..100 service quality: scales income, drives growth
  problem: ProblemId | null
  opened: number // game month it opened
}

export interface ManagerCandidate { id: string; name: string; level: number }

const MANAGER_NAMES = ['Fatma Yıldız', 'Hakan Çetin', 'Gül Aydoğan', 'Serkan Polat', 'Nilüfer Kaya', 'Volkan Demir', 'Aylin Uçar', 'Orhan Taş', 'Pınar Kurt', 'Mustafa Er'] as const

const mix = (seed: number, month: number, n: number): number => {
  let x = (seed ^ (month * 2654435761) ^ (n * 40503)) >>> 0
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0
  return (x ^ (x >>> 16)) >>> 0
}

export const managerSalary = (m: Pick<Manager, 'level'>, wage = MINIMUM_WAGE): number => Math.round(MANAGER_PAY[m.level] * wage)
export const managerTitle = (level: number): string => MANAGER_TITLES[Math.max(1, Math.min(MANAGER_MAX_LEVEL, level))]

/** Three applicants a month for the manager's seat, picked from the seed. */
export function managerCandidatesFor(seed: number, month: number): ManagerCandidate[] {
  const levels = [2, 3, mix(seed, month, 9) % 4 === 0 ? 5 : 4]
  return levels
    .map((level, i) => ({ id: `mg-${month}-${i}`, name: MANAGER_NAMES[mix(seed, month, i) % MANAGER_NAMES.length], level }))
    .filter((c, i, all) => all.findIndex((o) => o.name === c.name) === i)
}

const SEASON = [0.7, 0.7, 0.85, 1, 1.1, 1.3, 1.3, 1.3, 1.2, 1, 0.85, 0.7] as const

/** The branch's month at a price level: city fees, rent and wages all follow it. */
export function branchResult(branch: Branch, month: number, index = INDEX_BASE): { income: number; cost: number; net: number } {
  const city = CITIES[branch.city]
  const wage = minimumWage(index)
  const season = city.seasonal ? SEASON[(month - 1) % 12] : 1
  const income = Math.round((branch.clients * priced(city.fee, index) * season * (70 + 0.3 * branch.health)) / 100)
  const cost = priced(city.rent, index) + branch.clients * branchStaffCost(wage) + employerCost(managerSalary(branch.manager, wage))
  return { income, cost, net: income - cost }
}

export function newBranch(city: CityId, manager: ManagerCandidate, month: number): Branch {
  return { city, manager: { id: manager.id, name: manager.name, level: manager.level, tenure: 0 }, clients: BRANCH_START_CLIENTS, health: 70, problem: null, opened: month }
}

/** One month passes: the branch wins or loses clients, its health moves, and now and then something goes wrong. */
export function advanceBranch(branch: Branch, seed: number, month: number): Branch {
  const city = CITIES[branch.city]
  const level = branch.manager.level
  const growth = 1 + (level >= 3 ? 1 : 0) + (level >= 5 ? 1 : 0)
  const clients = branch.health < BRANCH_LOSS_HEALTH ? Math.max(0, branch.clients - 1) : Math.min(city.cap, branch.clients + growth)
  const drift = (level - 2) * 2 + (clients >= city.cap ? 1 : 0) - (branch.problem ? PROBLEM_HEALTH_LOSS : 0) + (mix(seed, month, 21) % 7) - 3
  const health = Math.max(0, Math.min(100, branch.health + drift))
  const problem = branch.problem ?? (mix(seed, month, 33) % 100 < 18 ? PROBLEM_IDS[mix(seed, month, 34) % PROBLEM_IDS.length] : null)
  return { ...branch, clients, health, problem, manager: { ...branch.manager, tenure: branch.manager.tenure + 1 } }
}

export function isValidBranch(value: unknown, level: number): value is Branch | null {
  if (value === null) return true
  if (level < 5 || typeof value !== 'object' || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  if (Object.keys(v).length !== 6 || !['city', 'manager', 'clients', 'health', 'problem', 'opened'].every((k) => k in v)) return false
  if (!(CITY_IDS as readonly unknown[]).includes(v.city)) return false
  const cap = CITIES[v.city as CityId].cap
  if (!Number.isInteger(v.clients) || (v.clients as number) < 0 || (v.clients as number) > cap) return false
  if (!Number.isInteger(v.health) || (v.health as number) < 0 || (v.health as number) > 100) return false
  if (v.problem !== null && !PROBLEM_IDS.includes(v.problem as ProblemId)) return false
  if (!Number.isInteger(v.opened) || (v.opened as number) < 1) return false
  const m = v.manager as Record<string, unknown>
  if (typeof m !== 'object' || m === null || Object.keys(m).length !== 4) return false
  return typeof m.id === 'string' && m.id.length > 0 && m.id.length <= 24 && typeof m.name === 'string' && m.name.length > 0 && m.name.length <= 24 &&
    Number.isInteger(m.level) && (m.level as number) >= 1 && (m.level as number) <= MANAGER_MAX_LEVEL && Number.isInteger(m.tenure) && (m.tenure as number) >= 0 && (m.tenure as number) < 10_000
}
