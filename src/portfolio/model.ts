import type { Prepayment, PrepaymentCash } from './prepayment'
import type { Courses, FounderArchetype } from '../management'
/** Portfolio data model: types, office constants, archetypes and the candidate pool. */
import type { Branch } from '../branch'
import { TRAIT_IDS, type TraitId } from '../crew'
import type { DevOffice } from '../dev'
import type { GoalResult, PendingEvent, PortfolioGoal, StoryProgress } from '../events'
import type { LateState } from '../lateGame'
import type { Look } from '../look'
import { mulberry32 } from './random'
import { specialtyFor, type SpecialtyId } from './specialty'
import type { DecorId, PerkId, PersonGear } from '../shop'

export type OfficeLevel = 1 | 2 | 3 | 4 | 5


export const FOUNDER_CAPACITY = 48 // points per month (12 a week)
export const MAX_EMPLOYEES = 2 // one shared desk: the second hire hot-desks (x0.95 each)
export const SEATS: Record<OfficeLevel, number> = { 1: 0, 2: 2, 3: 4, 4: 6, 5: 6 } // employee desks each office holds
/** Most employees an office holds: two per desk (PEOPLE_PER_DESK in shop.ts), sharing costs capacity and morale. */
export const TEAM_CAP: Record<OfficeLevel, number> = { 1: 0, 2: 4, 3: 8, 4: 12, 5: 12 }
export const OFFICE_NAMES: Record<OfficeLevel, string> = { 1: 'Garaj ofis', 2: 'Küçük bordro ofisi', 3: 'Modern ofis', 4: 'Yönetim katı', 5: 'Genel merkez' }
/** The same names in the dative, for "... taşındınız". */
export const OFFICE_NAMES_TO: Record<OfficeLevel, string> = { 1: 'Garaj ofise', 2: 'Küçük bordro ofisine', 3: 'Modern ofise', 4: 'Yönetim katına', 5: 'Genel merkeze' }
export const HOT_DESK_PERCENT = 95
/** Load (percent of capacity) from which the team counts as full: work slows, error risk and fatigue rise. */
export const BUSY_LOAD_PERCENT = 85
export const FATIGUE_LOAD_PERCENT = BUSY_LOAD_PERCENT
export const FATIGUE_LOSS_PERCENT = 15
export const CANDIDATES_PER_MONTH = 3
export const WEEKS_PER_MONTH = 4
export const LATE_DISCOUNT_PERCENT = 25
export const MAX_HISTORY = 12

export const RENT: Record<OfficeLevel, number> = { 1: 35_000, 2: 100_000, 3: 300_000, 4: 600_000, 5: 1_000_000 }

export interface UpgradeSpec {
  clients: number // minimum client count
  cash: number // minimum cash
  cost: number // one-off moving cost
  reputation: number // minimum reputation
}
/** What it takes to move into office level N. */
export const UPGRADES: Record<2 | 3 | 4 | 5, UpgradeSpec> = {
  2: { clients: 5, cash: 2_500_000, cost: 600_000, reputation: 0 },
  3: { clients: 8, cash: 8_000_000, cost: 2_500_000, reputation: 50 },
  4: { clients: 11, cash: 15_000_000, cost: 6_000_000, reputation: 70 },
  5: { clients: 13, cash: 25_000_000, cost: 10_000_000, reputation: 85 },
}

/** Goksel Bey joins the top floor: a fixed monthly salary, in return he simplifies the payroll files. */
export const GOKSEL_SALARY = 400_000
export const GOKSEL_CAPACITY = 8 // capacity points his simpler files are worth
export const GOKSEL_HOLDING_ERROR = 6
export const GOKSEL_ERROR = 2 // error-rate points removed
export const UPGRADE_MIN_CASH = UPGRADES[2].cash
export const MOVE_COST = UPGRADES[2].cost
export const ERROR_PENALTY_PERCENT = 25
export const TEKIN_SALARY = 80_000 // Tekir Abi's monthly wage
export const MAX_RAISE = 30 // percent a client's fee may rise over the catalog price
export const LOYALTY_START = 50
export const LOYALTY_LEAVE = 15 // a client this unhappy walks away at month end
export const RAISE_ASKS = [5, 10, 15] as const
export const FOUNDER_LIVING = 110_000 // kuruş per month
/** Client satisfaction at month end: on time adds, late or wrong takes away, and every month drifts a little down. */
export const LOYALTY_ON_TIME = 4
export const LOYALTY_LATE = 12
export const LOYALTY_ERROR = 8
export const LOYALTY_DRIFT = 2
/** A new graduate gains capacity in their second and fourth month. */
export const JUNIOR_GROWTH = 3
export const JUNIOR_GROWTH_MONTHS: readonly number[] = [2, 4]
/** Rent and the founder's costs climb PRICE_STEP_PERCENT every PRICE_STEP_MONTHS months. */
export const PRICE_STEP_PERCENT = 5
export const PRICE_STEP_MONTHS = 3

/** Cost-of-living index (percent): rent and the founder's costs climb PRICE_STEP_PERCENT every PRICE_STEP_MONTHS months. */
export function priceIndexPercent(month: number): number {
  return 100 + PRICE_STEP_PERCENT * Math.floor(Math.max(0, month - 2) / PRICE_STEP_MONTHS)
}

export function indexed(base: number, month: number): number {
  return Math.round((base * priceIndexPercent(month)) / 100 / 5_000) * 5_000
}

export type ArchetypeId = 'junior' | 'steady' | 'expert' | 'tired'

export interface Archetype {
  id: ArchetypeId
  label: string
  capacity: number // points per month
  salary: number // kuruş per month
  blurb: string
}

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  junior: { id: 'junior', label: 'Yeni mezun', capacity: 26, salary: 80_000, blurb: `Ucuz. ${JUNIOR_GROWTH_MONTHS.join('. ve ')}. ayda +${JUNIOR_GROWTH} kapasite kazanır.` },
  steady: { id: 'steady', label: 'Dengeli uzman', capacity: 34, salary: 120_000, blurb: 'Güvenilir, sürprizsiz.' },
  expert: { id: 'expert', label: 'Deneyimli', capacity: 42, salary: 175_000, blurb: 'Yüksek kapasite, yüksek maaş.' },
  tired: { id: 'tired', label: 'Hızlı ama yorulur', capacity: 40, salary: 135_000, blurb: `Doluluk %${FATIGUE_LOAD_PERCENT}'i aşınca kapasitesi %${FATIGUE_LOSS_PERCENT} düşer.` },
}

export const CANDIDATE_NAMES = [
  'Ayşe Kaya', 'Mehmet Demir', 'Elif Şahin', 'Can Yıldız', 'Zeynep Arslan', 'Burak Çelik', 'Deniz Aksoy', 'Selin Koç',
  'Emre Aydın', 'Ece Polat', 'Murat Öztürk', 'Gizem Kurt', 'Kerem Aslan', 'Naz Erdem', 'Onur Güneş', 'Pınar Tan',
]

export interface Candidate {
  id: string
  name: string
  archetype: ArchetypeId
  capacity: number
  salary: number
  trait: TraitId
  specialty?: SpecialtyId // sector group this person knows best (saves without it fall back to fallbackSpecialty)
}

export interface Employee extends Candidate {
  courses?: Courses
  leave?: { month: number; active: boolean }
  tenure: number // months on the team
  promotedAtTenure?: number // tenure at the last promotion
  trainings: number // courses taken (0..3)
  morale: number // 0..100: slow-moving mood that scales output
  level: number // 1..5: grows with promotions
  look?: Look // picked in the creator; absent means the stable look from the name (lookFor)
  gear: PersonGear // computer and desk pieces this person owns
}

export interface PortfolioClient {
  id: string
  payrolls: number // current payroll count (drifts over time)
  remaining: number // workload points still to do this month
  lateStreak: number // consecutive late months (a second one ends the contract)
  late: boolean // missed this month's pay-day deadline
  settled: boolean // invoice collected this month
  paid: number // kuruş collected this month
  raise: number // percent added to the catalog fee by year-end negotiations (0..MAX_RAISE)
  loyalty: number // 0..100: how happy the client is with the service
  asked: boolean // already negotiated a raise this month
  track?: { paid: number; late: number }
  since?: number // month the contract was signed (for long-relationship achievements)
  renewedAt?: number // month the latest annual contract renewal was accepted
}

export interface ReportLine {
  prepaidBaseFee?: number
  clientId: string
  payrolls: number
  fee: number
  done: number // workload points completed
  paid: number
  late: boolean
  penalty: number // error compensation for this client (0 = no error)
}

/** Months a client who walked away stays off the offer list (and out of referrals and story offers). */
export const DEPARTED_COOLDOWN = 4

export function currentDepartures(portfolio: Pick<Portfolio, 'rivalDepartures' | 'otherDepartures'>): string[] {
  return [...(portfolio.rivalDepartures ?? []), ...(portfolio.otherDepartures ?? [])]
}

/** Block returning clients in the month they left and for the next DEPARTED_COOLDOWN months. */
export function coolingOff(portfolio: Pick<Portfolio, 'rivalDepartures' | 'otherDepartures'> & { history: readonly Pick<PortfolioReport, 'month' | 'departed'>[] }, month: number): Set<string> {
  return new Set([
    ...currentDepartures(portfolio),
    ...portfolio.history.filter((report) => report.month <= month && month - report.month <= DEPARTED_COOLDOWN).flatMap((report) => report.departed),
  ])
}

export interface PortfolioReport {
  prepayment?: PrepaymentCash & { applied: number }
  insurance?: { premium: number; fine: number; covered: number }
  repair?: number // used-laptop repairs paid this month (part of expenses)
  repairs?: string[] // names of the employees whose used laptop broke this month
  month: number
  lines: ReportLine[]
  departed: string[]
  income: number
  rent: number
  founder: number
  salary: number
  moveCost: number
  expenses: number // rent + founder + salary + moveCost + premium + repair
  eventNet: number // money from event cards (signed)
  goalBonus: number
  goals: GoalResult[]
  penalty: number // total error compensation
  net: number // income + eventNet + goalBonus - penalty - expenses
  startingCash: number
  endingCash: number
  capacity: number
  workload: number
}

export interface JourneyStats {
  payrolls: number
  complete: boolean // includes the entire run
  longest: { clientId: string; months: number } | null
}

export interface Portfolio {
  prepayments?: Record<string, Prepayment>
  prepaymentCash?: PrepaymentCash
  founderArchetype?: FounderArchetype
  founderCourses?: Courses
  insured?: boolean
  lastTransferMonth?: number
  level: OfficeLevel
  week: number // 1..4
  clients: PortfolioClient[]
  offerIds: string[]
  employees: Employee[]
  candidates: Candidate[]
  seed: number
  collected: number // kuruş collected so far this month
  oneOff: number // one-off costs paid this month (office move, severance)
  event: PendingEvent | null // card waiting for an answer
  crisisLoss?: number // part of weekMod that only affects staff without crisis protection
  weekMod: number // capacity points gained (+) or lost (-) this week
  riskBoost: number // extra error risk this month, percentage points
  eventNet: number // money from event cards this month (signed)
  eventsThisMonth: number
  goals: PortfolioGoal[]
  reputation: number // 0..100: unlocks bigger clients
  perks: PerkId[] // permanent office upgrades, in purchase order
  founderGear: PersonGear // the founder's own pieces (their computer always counts as new and never wears)
  desks: number // employee desks bought (two people may share one)
  capBonus: number // Happy Hour capacity points this month
  founderTrainings: number // courses the founder took (0..3)
  monthMod: number // capacity points the calendar takes this month (0 or negative)
  decor: DecorId[] // office decorations bought
  achievements: string[] // earned achievement ids
  tekin: boolean // Tekir Abi works here (hired for a one-off fee)
  goksel: boolean // Goksel Bey (level 4): fixed salary, simpler payroll files
  intern: number // months of the yearly internship still to run (0 = none)
  dev: DevOffice // level 5: the software office and the payroll program project
  late: LateState // late-game spending history and the rival's pressure
  branch: Branch | null // level 5: the branch office in another city
  overtime: number // this month's overtime plan (0 normal, 1 busy, 2 very busy)
  tea: number // this month's tea plan (0 normal, 1 frequent, 2 tea hour); needs Tekir Abi
  stories: Record<string, StoryProgress> // client story chains in progress or finished, by story id
  history: PortfolioReport[]
  // Work assignment board (optional: missing means nobody is assigned and all work comes from the shared pool).
  assign?: Record<string, string | [string, string]> // primary owner, or two owners
  departments?: Partial<Record<SpecialtyId, string>> // department -> senior manager
  rivalOfferMonth?: number
  rivalDepartures?: string[]
  otherDepartures?: string[] // voluntary cancellations and story exits this month
  journey?: JourneyStats
  founderSpecialty?: SpecialtyId
}


function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step
}

/** Deterministic candidate pool for a month; names already on the team are skipped. */
export function candidatesFor(seed: number, month: number, takenNames: readonly string[]): Candidate[] {
  const rand = mulberry32((seed * 104_729 + month * 15_485_863) >>> 0)
  const names = CANDIDATE_NAMES.filter((name) => !takenNames.includes(name))
  const ids = Object.keys(ARCHETYPES) as ArchetypeId[]
  const out: Candidate[] = []
  for (let i = 0; i < CANDIDATES_PER_MONTH; i += 1) {
    const archetype = ARCHETYPES[ids[Math.floor(rand() * ids.length)]]
    const name = names.splice(Math.floor(rand() * names.length), 1)[0]
    const spread = archetype.id === 'junior' ? 1 : 2
    const capacity = archetype.capacity + Math.floor(rand() * (spread * 2 + 1)) - spread
    const salary = roundTo(archetype.salary * (0.95 + rand() * 0.1), 5_000)
    const trait = TRAIT_IDS[Math.floor(mulberry32((seed * 17 + month * 31 + i * 7) >>> 0)() * TRAIT_IDS.length)]
    out.push({ id: `c${month}-${i}`, name, archetype: archetype.id, capacity, salary, trait, specialty: specialtyFor(seed, month, i) })
  }
  return out
}

export function candidateRange(archetype: ArchetypeId): { capMin: number; capMax: number; salMin: number; salMax: number } {
  const a = ARCHETYPES[archetype]
  const spread = archetype === 'junior' ? 1 : 2
  return { capMin: a.capacity - spread, capMax: a.capacity + spread, salMin: Math.floor(a.salary * 0.9), salMax: Math.ceil(a.salary * 1.1) }
}

/** The month the portfolio is in: the one after the last closed month (the first played month is 2). Wear and breakdowns count from it. */
export function portfolioMonth(portfolio: Pick<Portfolio, 'history'>): number {
  return (portfolio.history[portfolio.history.length - 1]?.month ?? 1) + 1
}
