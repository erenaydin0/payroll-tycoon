import { sbText } from '../format'
import { LEVEL_CAPACITY, grossSalary, minimumWage } from '../economy'
import { priceIndex } from '../inflation'
import type { Prepayment, PrepaymentCash } from './prepayment'
import type { Courses, FounderArchetype } from '../management'
/** Portfolio data model: types, office constants, archetypes and the candidate pool. */
import type { Branch } from '../branch'
import { START_LEVEL, TRAITS, TRAIT_IDS, type TraitId } from '../crew'
import type { DevOffice } from '../dev'
import type { GoalResult, PendingEvent, PortfolioGoal, StoryProgress } from '../events'
import type { LateState } from '../lateGame'
import type { Look } from '../look'
import { mulberry32 } from './random'
import type { Restructuring } from './restructuring'
import { specialtyFor, type SpecialtyId } from './specialty'
import type { DecorId, PerkId, PersonGear } from '../shop'

export type OfficeLevel = 1 | 2 | 3 | 4 | 5

export const OFFICE_NAMES: Record<OfficeLevel, string> = { 1: 'Garaj ofis', 2: 'Küçük bordro ofisi', 3: 'Modern ofis', 4: 'Yönetim katı', 5: 'Genel merkez' }
/** The same names in the dative, for "... taşındınız". */
export const OFFICE_NAMES_TO: Record<OfficeLevel, string> = { 1: 'Garaj ofise', 2: 'Küçük bordro ofisine', 3: 'Modern ofise', 4: 'Yönetim katına', 5: 'Genel merkeze' }
/** Load (percent of capacity) from which the team counts as full: work slows, error risk and fatigue rise. */
export const BUSY_LOAD_PERCENT = 85
export const FATIGUE_LOAD_PERCENT = BUSY_LOAD_PERCENT
export const FATIGUE_LOSS_PERCENT = 15
export const CANDIDATES_PER_MONTH = 3
export const WEEKS_PER_MONTH = 4
export const LATE_DISCOUNT_PERCENT = 25
export const MAX_HISTORY = 12
/** Moving office takes a week: that week the team works at this share of its capacity. */
export const MOVE_CAPACITY_PERCENT = 50

export const GOKSEL_CAPACITY = 40 // monthly sb his simpler files are worth
export const GOKSEL_HOLDING_ERROR = 6
export const GOKSEL_ERROR = 2 // error-rate points removed
export const ERROR_PENALTY_PERCENT = 25
export const MAX_RAISE = 30 // percent a client's fee may rise over the catalog price
export const LOYALTY_START = 50
export const LOYALTY_LEAVE = 15 // a client this unhappy walks away at month end
/** January asks: real percent on top of catching the fee up to the year's price level. */
export const RAISE_ASKS = [0, 5, 10] as const
/** Client satisfaction at month end: on time adds, late or wrong takes away, and every month drifts a little down. */
export const LOYALTY_ON_TIME = 4
export const LOYALTY_LATE = 12
export const LOYALTY_ERROR = 8
export const LOYALTY_DRIFT = 2
/** A new graduate gains capacity in their second and fourth month. */
export const JUNIOR_GROWTH = 15
export const JUNIOR_GROWTH_MONTHS: readonly number[] = [2, 4]
export type ArchetypeId = 'junior' | 'steady' | 'expert' | 'tired'

export interface Archetype {
  id: ArchetypeId
  label: string
  blurb: string
}

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  junior: { id: 'junior', label: 'Yeni mezun', blurb: `Ucuz. ${JUNIOR_GROWTH_MONTHS.join('. ve ')}. ayda +${sbText(JUNIOR_GROWTH)} kapasite kazanır.` },
  steady: { id: 'steady', label: 'Dengeli uzman', blurb: 'Güvenilir, sürprizsiz.' },
  expert: { id: 'expert', label: 'Deneyimli', blurb: 'Yüksek kapasite, yüksek maaş.' },
  tired: { id: 'tired', label: 'Hızlı ama yorulur', blurb: `Doluluk %${FATIGUE_LOAD_PERCENT}'i aşınca kapasitesi %${FATIGUE_LOSS_PERCENT} düşer.` },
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
  salary: number // gross, in kuruş per month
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
  gear: PersonGear // computer and pieces this person owns
  joinedWeek?: number // hired in this week of the current month (2..4): the month's salary counts from it
}

export interface PortfolioClient {
  id: string
  payrolls: number // current client headcount (drifts over time)
  remaining: number // sb still to do this month
  lateStreak: number // consecutive late months (a second one ends the contract)
  late: boolean // missed this month's pay-day deadline
  settled: boolean // invoice collected this month
  paid: number // kuruş collected this month
  raise: number // real percent added to the list fee by negotiations (0..MAX_RAISE)
  feeIndex: number // price level the fee is set at: the index of the year it was signed or last caught up (see inflation.ts)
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
  feeIndex: number // the client's price level this month
  fee: number
  done: number // sb completed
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
  debtPayment?: number // restructuring instalment paid at this close (a cash flow, not an expense)
  windfall?: number // the return-summary bonus received this month (a cash flow, not income)
  lines: ReportLine[]
  departed: string[]
  income: number
  rent: number
  founder: number
  salary: number // gross wages
  sgk: number // employer social security contributions
  licences: number // payroll team software licences
  devMaintenance?: number // upkeep of the own program and its modules
  moveCost: number
  expenses: number // rent + founder + salary + sgk + licences + devMaintenance + moveCost + premium + repair
  eventNet: number // money from event cards (signed)
  goalBonus: number
  goals: GoalResult[]
  penalty: number // total error compensation
  interest: number // deposit interest on the month's opening cash (taxable)
  tax: number // corporate tax on the month's profit (from the second floor on)
  net: number // after tax: income + eventNet + goalBonus + interest - penalty - expenses - fine + covered - tax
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
  weekMod: number // sb gained (+) or lost (-) this week
  riskBoost: number // extra error risk this month, percentage points
  eventNet: number // money from event cards this month (signed)
  eventsThisMonth: number
  goals: PortfolioGoal[]
  reputation: number // 0..100: unlocks bigger clients
  perks: PerkId[] // permanent office upgrades, in purchase order
  founderGear: PersonGear // the founder's own pieces (their computer always counts as new and never wears)
  program: boolean // basic payroll program subscription
  capBonus: number // Happy Hour percentage added to this month’s capacity
  founderTrainings: number // courses the founder took (0..3)
  monthMod: number // percentage of monthly capacity lost to the calendar (0 or negative)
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
  interim?: number // percent of the July interim raise given this year; the January raise takes it back into account
  journey?: JourneyStats
  founderSpecialty?: SpecialtyId
  moveWeek?: number // the week of this month the office moved in: that week runs at MOVE_CAPACITY_PERCENT
  monthUse?: { overtime: number; program: boolean } // the strongest overtime plan and the subscription in weeks already worked this month
  windfall?: number // cash received this month outside the report lines (the return-summary bonus)
  restructuring?: Restructuring
}


export function capacityRange(level: number): { min: number; max: number } {
  const base = LEVEL_CAPACITY[level - 1]
  return { min: Math.ceil(base * 90 / 100), max: Math.floor(base * 110 / 100) }
}

function makeCandidate(seed: number, month: number, slot: number, id: string, name: string, archetype: ArchetypeId, level: number, roll: number): Candidate {
  const { min, max } = capacityRange(level)
  const trait = TRAIT_IDS[Math.floor(mulberry32((seed * 17 + month * 31 + slot * 7) >>> 0)() * TRAIT_IDS.length)]
  const salary = grossSalary(level, TRAITS[trait].salaryPercent, minimumWage(priceIndex(seed, month)))
  return { id, name, archetype, capacity: min + Math.floor(roll * (max - min + 1)), salary, trait, specialty: specialtyFor(seed, month, slot) }
}

function candidateNames(taken: Set<string>, rand: () => number): string {
  const first = Math.floor(rand() * CANDIDATE_NAMES.length)
  for (let i = 0; i < CANDIDATE_NAMES.length ** 2; i += 1) {
    const index = (first + i) % CANDIDATE_NAMES.length
    const swap = Math.floor(i / CANDIDATE_NAMES.length)
    const name = CANDIDATE_NAMES[index].split(' ')[0] + ' ' + CANDIDATE_NAMES[(index + swap) % CANDIDATE_NAMES.length].split(' ')[1]
    if (!taken.has(name)) {
      taken.add(name)
      return name
    }
  }
  // The largest office can already have hired every combination after turnover.
  let suffix = 2
  while (taken.has(`${CANDIDATE_NAMES[first]} ${suffix}`)) suffix += 1
  const name = `${CANDIDATE_NAMES[first]} ${suffix}`
  taken.add(name)
  return name
}

export function candidatesFor(seed: number, month: number, takenNames: readonly string[]): Candidate[] {
  const rand = mulberry32((seed * 104_729 + month * 15_485_863) >>> 0)
  const taken = new Set(takenNames)
  const kinds: readonly ArchetypeId[] = ['junior', rand() < 0.5 ? 'steady' : 'tired', 'expert']
  return Array.from({ length: CANDIDATES_PER_MONTH }, (_, i) => {
    const archetype = kinds[i]
    const name = candidateNames(taken, rand)
    return makeCandidate(seed, month, i, `c${month}-${i}`, name, archetype, START_LEVEL[archetype], rand())
  })
}

export function bulkCandidates(pf: Pick<Portfolio, 'seed' | 'employees' | 'candidates'>, month: number, level: number, count: number): Candidate[] {
  const ids = new Set(pf.employees.map(({ id }) => id))
  const names = new Set([...pf.employees, ...pf.candidates].map(({ name }) => name))
  let slot = 0
  return Array.from({ length: count }, () => {
    while (ids.has(`b${month}-${slot}`)) slot += 1
    const i = slot++
    const rand = mulberry32((pf.seed * 104_729 + month * 15_485_863 + (i + 1) * 8191) >>> 0)
    const archetype = level === 1 ? 'junior' : level === 2 && rand() < 0.5 ? 'tired' : level >= 3 ? 'expert' : 'steady'
    return makeCandidate(pf.seed, month, i + CANDIDATES_PER_MONTH, `b${month}-${i}`, candidateNames(names, rand), archetype, level, rand())
  })
}

/** The month the portfolio is in: the one after the last closed month (the first played month is 2). Wear and breakdowns count from it. */
export function portfolioMonth(portfolio: Pick<Portfolio, 'history'>): number {
  return (portfolio.history[portfolio.history.length - 1]?.month ?? 1) + 1
}
