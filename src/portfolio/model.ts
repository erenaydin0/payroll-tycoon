import type { StaffId } from './staff'
import { sbText } from '../format'
import { LEVEL_CAPACITY } from '../economy'
import type { Prepayment, PrepaymentCash } from './prepayment'
import type { Courses, FounderArchetype } from '../management'
/** Portfolio data model: types, office constants, archetypes and the candidate pool. */
import type { Branch } from '../branch'
import type { TraitId } from '../crew'
import type { DevOffice } from '../dev'
import type { GoalResult, PendingEvent, PortfolioGoal, StoryProgress } from '../events'
import type { LateState } from '../lateGame'
import type { Look } from '../look'
import type { IncentiveLines } from './incentives'
import type { PersonCard } from './card'
import type { SalesState } from './sales'
import type { Leaver } from './leavers'
import type { Pity } from './recruiting'
import type { Restructuring } from './restructuring'
import type { Credit, CreditFlow, CreditLines } from './creditRules'
import type { SpecialtyId } from './specialty'
import type { BenefitId, Benefits, CertId, Documents } from './spendingRules'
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

export const ERROR_PENALTY_PERCENT = 25
export const MAX_RAISE = 30 // percent a client's fee may rise over the catalog price
/** The lowest `raise` a contract can carry: a table deal at the bottom of the range (negotiation.ts, MIN_DEAL_RAISE). */
export const MIN_RAISE = -16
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

export interface Candidate {
  id: string
  name: string
  archetype: ArchetypeId
  capacity: number
  salary: number // gross, in kuruş per month
  trait: TraitId
  specialty?: SpecialtyId // sector group this person knows best (saves without it fall back to fallbackSpecialty)
  born: number // game month of birth (can be negative): age grows with the game years (see people.ts)
  disabled?: true // a disabled person from the İŞKUR list: counts toward the quota, employer premium paid by the state
  iskur?: true // finished the İŞKUR on-the-job training here: 12 months of employer premium support once hired
  card?: PersonCard // skills, rarity, card traits and the hidden trait (card.ts); absent only in hand-built test people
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
  extra?: true // hired above the last 12 months' average team size on floor 3+: additional-employment support (incentives.ts)
  certs?: CertId[] // certificates this person holds (spendingRules.ts): lasting output and error effects
  sales?: true // works in the sales department (F1, sales.ts): brings leads, no payroll capacity
}

export interface PortfolioClient {
  id: string
  payrolls: number // current client headcount (drifts over time)
  remaining: number // sb still to do this month
  lateStreak: number // consecutive late months (a second one ends the contract)
  late: boolean // missed this month's pay-day deadline
  settled: boolean // invoice collected this month
  paid: number // kuruş collected this month
  raise: number // real percent added to the standard fee by negotiations (MIN_RAISE..MAX_RAISE; a table deal under list −5 % is negative)
  feeIndex: number // price level the fee is set at: the index of the year it was signed or last caught up (see inflation.ts)
  loyalty: number // 0..100: how happy the client is with the service
  asked: boolean // already negotiated a raise this month
  track?: { paid: number; late: number }
  since?: number // month the contract was signed (for long-relationship milestones and achievements)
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
  discount?: number // percent off the fee for documents the office lacked (spendingRules.ts, DOC_DISCOUNT_PERCENT steps)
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
  benefits?: number // the team's benefits billed this month (part of expenses)
  marketing?: number // the marketing budget billed this month (part of expenses)
  upkeep?: number // the owned building's upkeep this month (part of expenses; its rent is then 0)
  expenses: number // rent + founder + salary + sgk + licences + devMaintenance + moveCost + premium + repair + benefits + marketing + upkeep
  eventNet: number // money from event cards (signed)
  goalBonus: number
  goals: GoalResult[]
  penalty: number // total error compensation
  interest: number // deposit interest on the month's opening cash (taxable)
  tax: number // corporate tax on the month's profit (from the second floor on)
  net: number // after tax: income + eventNet + goalBonus + interest - penalty - expenses - fine + covered + incentives - credit costs - tax
  startingCash: number
  endingCash: number
  capacity: number
  workload: number
  staff: number // payroll team size (employees, without the founder) at the close: the additional-employment baseline
  incentives?: IncentiveLines // state incentives booked at this close (incentives.ts); net is added to the result
  credit?: CreditLines // E4 (creditRules.ts): interest is part of the result, instalments and loan cash are flows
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
  milestones: string[] // company milestones reached (goals/milestones.ts)
  tekir: boolean // Tekir Abi works here (hired for a one-off fee)
  koksal: boolean // Koksal Bey (level 4): fixed salary; capacity, error and shield effects (castRules.ts)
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
  monthUse?: { overtime: number; program: boolean; benefits?: BenefitId[] } // the strongest overtime plan, the subscription and the benefits in weeks already worked this month
  windfall?: number // cash received this month outside the report lines (the return-summary bonus)
  restructuring?: Restructuring
  ownPayroll?: number // sb of the office's own payroll still to process this month (floor 2+): done with spare capacity
  informal?: number // an uninsured worker is on the books through this month (the 'informal' card): inspections may come
  incentiveBan?: number // caught with an uninsured worker: no incentives through this month
  benefits?: Benefits // team benefits switched on, with the month each started (E5, spendingRules.ts)
  marketing?: number // the marketing budget step (1..MAX_MARKETING); absent means none
  documents?: Documents // KVKK and ISO 27001: the last month each is valid in
  poolDraw?: number // times this month's pool was drawn again (re-advertised or refreshed): the next draw's salt
  readvertised?: number // TL re-advertisements this month (recruiting.ts, READVERTISE.perMonth)
  pity?: Pity // paid refreshes since the last card of at least each rarity (recruiting.ts, PITY)
  secondIntern?: true // the second intern bought with Kaşe works while the yearly internship runs
  staff?: StaffId[] // named staff on the team (staff.ts): Nermin Hanım, Cem, Elif, Derya Hanım, in STAFF_IDS order
  fair?: true // Derya Hanım's career fair was held this month (Kaşe, once a month)
  nightCare?: true // Cem's night maintenance was bought this month (Kaşe, once a month; castRules.ts)
  advisor?: number // the last month Köksal Bey consults from outside (Kaşe, floor 3 until he joins; castRules.ts)
  brew?: true // Tekir Abi's special brew (a Kaşe unlock): paid tea plans lift morale more
  cat?: number // Tekir's cat lives in the office (a Kaşe unlock); the times it was petted
  leavers?: Leaver[] // people who left this month (retired, resigned, poached), each with its reason line (leavers.ts)
  credit?: Credit // E4 (creditRules.ts): score, loans, KOSGEB application, owned building; absent until the first close
  creditFlow?: CreditFlow // credit cash moved this month (loans drawn, repaid early, building bought or sold)
  sales?: SalesState // F1 (sales.ts): lead sources and expiry, the open negotiation table, lapsed leads, win counters
}


export function capacityRange(level: number): { min: number; max: number } {
  const base = LEVEL_CAPACITY[level - 1]
  return { min: Math.ceil(base * 90 / 100), max: Math.floor(base * 110 / 100) }
}

/** The month the portfolio is in: the one after the last closed month (the first played month is 2). Wear and breakdowns count from it. */
export function portfolioMonth(portfolio: Pick<Portfolio, 'history'>): number {
  return (portfolio.history[portfolio.history.length - 1]?.month ?? 1) + 1
}
