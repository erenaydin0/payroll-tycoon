/**
 * Payroll Tycoon - P1 portfolio rules: clients with payroll counts and pay
 * days, workload vs capacity, a four-week month with month-end payment of
 * delivered work, the month-end report and the office level.
 *
 * Pure functions only. Money is integer kuruş (100 = 1 TL). Client terms come
 * from a fixed catalog plus the client's current payroll count; saves keep ids
 * and progress, so balance can be tuned without migrating saves.
 */

import { calendarMod, MONTH_MOD_MIN } from './calendar'
import { advanceBranch, branchResult, isValidBranch, type Branch } from './branch'
import { NO_LATE, fairBonus, isValidLate, nextRival, rivalLoss, type LateState } from './lateGame'
import { NO_DEV, PROGRAM_CAPACITY, PROGRAM_ERROR, advanceDev, devLicence, devSalaryTotal, isValidDevOffice, moduleTotals, programDone, type DevOffice } from './dev'
import {
  INTERN_CAPACITY,
  INTERN_PAY,
  MENTEE_CAPACITY,
  MENTEE_ERROR,
  MENTEE_MORALE,
  MENTOR_CAPACITY,
  mentorships,
  MAX_LEVEL,
  PROMOTION_ERROR,
  START_LEVEL,
  promotionsOf,
  MAX_TEA,
  MORALE_START,
  TEA_PLANS,
  OVERTIME_PLANS,
  MAX_OVERTIME,
  TRAITS,
  TRAIT_IDS,
  clampMorale,
  isTraitId,
  moraleErrorShift,
  moraleFactorPercent,
  moraleShift,
  traitForName,
  type TraitId,
} from './crew'
import { isValidAchievementList } from './achievements'
import {
  GOAL_CASH_STEP,
  GOAL_REWARD,
  GOALS_PER_MONTH,
  MAX_EVENTS_PER_MONTH,
  RISK_BOOST_MAX,
  WEEK_MOD_MAX,
  WEEK_MOD_MIN,
  isGoalResult,
  isPendingEvent,
  isPortfolioGoal,
  type GoalResult,
  type PendingEvent,
  type PortfolioGoal,
} from './events'

import {
  HAPPY_HOUR_POINTS,
  MAX_OFFERS,
  offerCountFor,
  gearCapacity,
  isValidGear,
  NO_GEAR,
  type Gear,
  MAX_TRAININGS,
  REPUTATION_MAX,
  REPUTATION_START,
  TRAINING_ERROR_STEP,
  clampReputation,
  isValidPerkList,
  isValidDecorList,
  type DecorId,
  minReputationFor,
  perkCapacity,
  reputationDelta,
  TRAINING_CAPACITY,
  type PerkId,
  PERKS,
} from './shop'

export type OfficeLevel = 1 | 2 | 3 | 4 | 5

export interface CatalogClient {
  id: string
  name: string
  sector: string
  payrolls: number // starting payroll count
  complexity: number // tenths: 10 = 1.0
  deadline: number // pay-day week (2..4): payrolls must be delivered by the end of it
  minLevel?: OfficeLevel // only offered to offices of this level or bigger (default 1)
}

export const CLIENT_CATALOG: readonly CatalogClient[] = [
  { id: 'mavi-firin', name: 'Mavi Fırın', sector: 'Fırın', payrolls: 6, complexity: 10, deadline: 3 },
  { id: 'cicek-atolyesi', name: 'Çiçek Atölyesi', sector: 'Çiçekçi', payrolls: 4, complexity: 12, deadline: 2 },
  { id: 'yildiz-kuafor', name: 'Yıldız Kuaför', sector: 'Kuaför', payrolls: 3, complexity: 13, deadline: 4 },
  { id: 'ege-kirtasiye', name: 'Ege Kırtasiye', sector: 'Kırtasiye', payrolls: 7, complexity: 10, deadline: 2 },
  { id: 'yesil-oto', name: 'Yeşil Oto Yıkama', sector: 'Oto yıkama', payrolls: 5, complexity: 10, deadline: 2 },
  { id: 'mert-nalbur', name: 'Mert Nalbur', sector: 'Nalbur', payrolls: 9, complexity: 10, deadline: 4 },
  { id: 'deniz-kafe', name: 'Deniz Kafe', sector: 'Kafe', payrolls: 10, complexity: 10, deadline: 3 },
  { id: 'sahil-pansiyon', name: 'Sahil Pansiyon', sector: 'Pansiyon', payrolls: 8, complexity: 11, deadline: 3 },
  { id: 'anka-nakliyat', name: 'Anka Nakliyat', sector: 'Nakliyat', payrolls: 11, complexity: 12, deadline: 4 },
  { id: 'lale-eczanesi', name: 'Lale Eczanesi', sector: 'Eczane', payrolls: 12, complexity: 12, deadline: 4 },
  { id: 'mor-dershane', name: 'Mor Dershane', sector: 'Dershane', payrolls: 14, complexity: 11, deadline: 3 },
  { id: 'kuzey-market', name: 'Kuzey Market', sector: 'Market', payrolls: 18, complexity: 10, deadline: 4 },
  { id: 'atlas-tekstil', name: 'Atlas Tekstil', sector: 'Tekstil atölyesi', payrolls: 22, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'yildirim-lojistik', name: 'Yıldırım Lojistik', sector: 'Lojistik', payrolls: 24, complexity: 12, deadline: 4, minLevel: 3 },
  { id: 'bogaz-otel', name: 'Boğaz Otel', sector: 'Otel', payrolls: 26, complexity: 11, deadline: 3, minLevel: 3 },
  { id: 'demir-celik', name: 'Demir Çelik Sanayi', sector: 'Fabrika', payrolls: 30, complexity: 10, deadline: 4, minLevel: 3 },
  { id: 'anadolu-holding', name: 'Anadolu Holding', sector: 'Holding', payrolls: 36, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'marmara-hastane', name: 'Marmara Hastanesi', sector: 'Hastane', payrolls: 42, complexity: 10, deadline: 4, minLevel: 4 },
  // Parody names of real firms: small local chains first, then bigger Turkish companies, then foreign giants for the headquarters.
  { id: 'simit-sarnici', name: 'Simit Sarnıcı', sector: 'Simitçi', payrolls: 5, complexity: 10, deadline: 2 },
  { id: 'kahve-dunyam', name: 'Kahve Dünyam', sector: 'Kahve', payrolls: 6, complexity: 11, deadline: 3 },
  { id: 'ahmet-efendi-kahveci', name: 'Ahmet Efendi Kahveci', sector: 'Kahveci', payrolls: 4, complexity: 10, deadline: 4 },
  { id: 'modo-dondurma', name: 'Modo Dondurma', sector: 'Dondurma', payrolls: 7, complexity: 11, deadline: 3 },
  { id: 'kofteci-yasuf', name: 'Köfteci Yasuf', sector: 'Köfteci', payrolls: 8, complexity: 10, deadline: 2 },
  { id: 'cigkofteci-veli-usta', name: 'Çiğköfteci Veli Usta', sector: 'Çiğ köfte', payrolls: 5, complexity: 10, deadline: 3 },
  { id: 'tavuk-alemi', name: 'Tavuk Alemi', sector: 'Tavuk', payrolls: 9, complexity: 11, deadline: 4 },
  { id: 'hamdi-lokantasi', name: 'Hamdi Lokantası', sector: 'Lokanta', payrolls: 12, complexity: 11, deadline: 3 },
  { id: 'karakoy-gulluoglan', name: 'Karaköy Güllüoğlan', sector: 'Baklava', payrolls: 10, complexity: 12, deadline: 2 },
  { id: 'devleti-kebap', name: 'Devleti Kebap', sector: 'Kebap', payrolls: 11, complexity: 11, deadline: 4 },
  { id: 'carsi-bakkal', name: 'Çarşı Bakkal', sector: 'Bakkal', payrolls: 3, complexity: 10, deadline: 3 },
  { id: 'cayci-cemal', name: 'Çaycı Cemal', sector: 'Çay ocağı', payrolls: 3, complexity: 10, deadline: 2 },
  { id: 'kustas', name: 'Kuştaş', sector: 'Nalbur', payrolls: 13, complexity: 10, deadline: 4 },
  { id: 'tekzan-kirtasiye', name: 'Tekzan Kırtasiye', sector: 'Kırtasiye', payrolls: 6, complexity: 10, deadline: 3 },
  { id: 'bom-market', name: 'BOM Market', sector: 'Market zinciri', payrolls: 20, complexity: 10, deadline: 4, minLevel: 3 },
  { id: 'b202', name: 'B202', sector: 'Market zinciri', payrolls: 22, complexity: 10, deadline: 3, minLevel: 3 },
  { id: 'sak-market', name: 'ŞAK Market', sector: 'Market zinciri', payrolls: 18, complexity: 10, deadline: 3, minLevel: 3 },
  { id: 'mikros', name: 'Mikros', sector: 'Market zinciri', payrolls: 28, complexity: 11, deadline: 4, minLevel: 3 },
  { id: 'lc-vaykiki', name: 'LC Vaykiki', sector: 'Giyim', payrolls: 26, complexity: 11, deadline: 3, minLevel: 3 },
  { id: 'katon', name: 'Katon', sector: 'Giyim', payrolls: 20, complexity: 12, deadline: 2, minLevel: 3 },
  { id: 'defakto', name: 'Defakto', sector: 'Giyim', payrolls: 24, complexity: 11, deadline: 4, minLevel: 3 },
  { id: 'yurtdisi-kargo', name: 'Yurtdışı Kargo', sector: 'Kargo', payrolls: 25, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'mnk-kargo', name: 'MNK Kargo', sector: 'Kargo', payrolls: 22, complexity: 12, deadline: 4, minLevel: 3 },
  { id: 'hizli-kargo', name: 'Hızlı Kargo', sector: 'Kargo', payrolls: 19, complexity: 11, deadline: 2, minLevel: 3 },
  { id: 'beyman', name: 'Beyman', sector: 'Perakende', payrolls: 30, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'vakik', name: 'Vakık', sector: 'Perakende', payrolls: 28, complexity: 12, deadline: 3, minLevel: 3 },
  { id: 'arcalik', name: 'Arçalık', sector: 'Beyaz eşya', payrolls: 52, complexity: 11, deadline: 4, minLevel: 4 },
  { id: 'vestal', name: 'Vestal', sector: 'Elektronik', payrolls: 46, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'ulkar', name: 'Ülkar', sector: 'Gıda', payrolls: 44, complexity: 10, deadline: 4, minLevel: 4 },
  { id: 'pinir-sut', name: 'Pınır Süt', sector: 'Gıda', payrolls: 38, complexity: 10, deadline: 3, minLevel: 4 },
  { id: 'sutus', name: 'Sütüş', sector: 'Süt ürünleri', payrolls: 36, complexity: 10, deadline: 4, minLevel: 4 },
  { id: 'eta-biskuvi', name: 'Eta', sector: 'Bisküvi', payrolls: 34, complexity: 10, deadline: 3, minLevel: 4 },
  { id: 'kos-holding', name: 'Koş Holding', sector: 'Holding', payrolls: 58, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'sabancal-holding', name: 'Sabancal Holding', sector: 'Holding', payrolls: 56, complexity: 12, deadline: 4, minLevel: 4 },
  { id: 'dogrus-holding', name: 'Doğruş Holding', sector: 'Holding', payrolls: 50, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'acibadam', name: 'Acıbadam Hastanesi', sector: 'Hastane', payrolls: 54, complexity: 11, deadline: 4, minLevel: 4 },
  { id: 'medipul', name: 'Medipul', sector: 'Hastane', payrolls: 48, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'pekasus', name: 'Pekasus Havayolları', sector: 'Havayolu', payrolls: 60, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'turk-hava-yoari', name: 'Türk Hava Yoları', sector: 'Havayolu', payrolls: 66, complexity: 13, deadline: 4, minLevel: 4 },
  { id: 'turkcel', name: 'Türkcel', sector: 'Telekom', payrolls: 52, complexity: 11, deadline: 3, minLevel: 4 },
  { id: 'turk-telesikom', name: 'Türk Telesikom', sector: 'Telekom', payrolls: 50, complexity: 11, deadline: 4, minLevel: 4 },
  { id: 'karabank', name: 'Karabank', sector: 'Banka', payrolls: 44, complexity: 12, deadline: 3, minLevel: 4 },
  { id: 'calisma-bankasi', name: 'Çalışma Bankası', sector: 'Banka', payrolls: 62, complexity: 12, deadline: 4, minLevel: 4 },
  { id: 'coca-cala', name: 'Coca-Cala', sector: 'İçecek', payrolls: 70, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'mcdonalts', name: 'McDonalt\'s', sector: 'Fast food', payrolls: 64, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'starbuks', name: 'Starbuks', sector: 'Kahve zinciri', payrolls: 60, complexity: 12, deadline: 3, minLevel: 5 },
  { id: 'googol', name: 'Googol', sector: 'Teknoloji', payrolls: 80, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'epple', name: 'Epple', sector: 'Teknoloji', payrolls: 76, complexity: 14, deadline: 4, minLevel: 5 },
  { id: 'microsaft', name: 'Microsaft', sector: 'Yazılım', payrolls: 84, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'amazun', name: 'Amazun', sector: 'E-ticaret', payrolls: 90, complexity: 14, deadline: 4, minLevel: 5 },
  { id: 'netfliks', name: 'Netfliks', sector: 'Yayıncılık', payrolls: 68, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'toyoto', name: 'Toyoto', sector: 'Otomotiv', payrolls: 78, complexity: 13, deadline: 4, minLevel: 5 },
  { id: 'volksvagon', name: 'Volksvagon', sector: 'Otomotiv', payrolls: 86, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'mercedez', name: 'Mercedez', sector: 'Otomotiv', payrolls: 82, complexity: 13, deadline: 4, minLevel: 5 },
  { id: 'samsong', name: 'Samsong', sector: 'Elektronik', payrolls: 80, complexity: 13, deadline: 3, minLevel: 5 },
  { id: 'ikeo', name: 'İKEO', sector: 'Mobilya', payrolls: 72, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'nayk', name: 'Nayk', sector: 'Spor giyim', payrolls: 66, complexity: 12, deadline: 3, minLevel: 5 },
  { id: 'adidos', name: 'Adidos', sector: 'Spor giyim', payrolls: 62, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'zura', name: 'Zura', sector: 'Giyim', payrolls: 70, complexity: 12, deadline: 3, minLevel: 5 },
  { id: 'hn', name: 'H&N', sector: 'Giyim', payrolls: 68, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'shall', name: 'Shall', sector: 'Enerji', payrolls: 88, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'nestlo', name: 'Nestlo', sector: 'Gıda', payrolls: 74, complexity: 12, deadline: 4, minLevel: 5 },
  { id: 'pfizar', name: 'Pfizar', sector: 'İlaç', payrolls: 78, complexity: 14, deadline: 3, minLevel: 5 },
  { id: 'simens', name: 'Simens', sector: 'Mühendislik', payrolls: 84, complexity: 14, deadline: 4, minLevel: 5 },
]

export const FEE_PER_PAYROLL = 25_000 // kuruş at complexity 1.0
export const FOUNDER_CAPACITY = 48 // points per month (12 a week)
export const MAX_EMPLOYEES = 2 // one shared desk: the second hire hot-desks (x0.95 each)
export const SEATS: Record<OfficeLevel, number> = { 1: 0, 2: 2, 3: 4, 4: 6, 5: 6 } // employees each office can seat
export const OFFICE_NAMES: Record<OfficeLevel, string> = { 1: 'Garaj ofis', 2: 'Küçük bordro ofisi', 3: 'Modern ofis', 4: 'Yönetim katı', 5: 'Genel merkez' }
export const HOT_DESK_PERCENT = 95
export const FATIGUE_LOAD_PERCENT = 85
export const FATIGUE_LOSS_PERCENT = 15
export const CANDIDATES_PER_MONTH = 3
export const WEEKS_PER_MONTH = 4
export const LATE_DISCOUNT_PERCENT = 25
export const MAX_HISTORY = 12

export const RENT: Record<OfficeLevel, number> = { 1: 35_000, 2: 100_000, 3: 300_000, 4: 600_000, 5: 1_000_000 }
export const MAX_CLIENTS: Record<OfficeLevel, number> = { 1: 6, 2: 9, 3: 12, 4: 15, 5: 18 }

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
export const GOKSEL_ERROR = 2 // error-rate points removed
export const UPGRADE_MIN_CLIENTS = UPGRADES[2].clients
export const UPGRADE_MIN_CASH = UPGRADES[2].cash
export const MOVE_COST = UPGRADES[2].cost
export const ERROR_PENALTY_PERCENT = 25
export const TEKIN_COST = 200_000 // one-off hiring fee for Tekin Abi
export const MAX_RAISE = 30 // percent a client's fee may rise over the catalog price
export const LOYALTY_START = 50
export const LOYALTY_LEAVE = 15 // a client this unhappy walks away at month end
export const RAISE_ASKS = [5, 10, 15] as const
export const FOUNDER_LIVING = 110_000 // kuruş per month in the portfolio loop (the guided month uses 450 TL)

/** Cost-of-living index (percent): rent and the founder's costs climb 5% every third month. */
export function priceIndexPercent(month: number): number {
  return 100 + 5 * Math.floor(Math.max(0, month - 2) / 3)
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
  junior: { id: 'junior', label: 'Yeni mezun', capacity: 26, salary: 80_000, blurb: 'Ucuz. 2. ve 4. ayda +3 kapasite kazanır.' },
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
}

export interface Employee extends Candidate {
  tenure: number // months on the team
  trainings: number // courses taken (0..3)
  morale: number // 0..100: slow-moving mood that scales output
  level: number // 1..5: grows with promotions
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
}

export interface ReportLine {
  clientId: string
  payrolls: number
  fee: number
  done: number // workload points completed
  paid: number
  late: boolean
  penalty: number // error compensation for this client (0 = no error)
}

export interface PortfolioReport {
  month: number
  lines: ReportLine[]
  departed: string[]
  income: number
  rent: number
  founder: number
  salary: number
  moveCost: number
  expenses: number // rent + founder + salary + moveCost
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

export interface Portfolio {
  level: OfficeLevel
  week: number // 1..4
  priorityId: string | null
  clients: PortfolioClient[]
  offerIds: string[]
  employees: Employee[]
  candidates: Candidate[]
  seed: number
  collected: number // kuruş collected so far this month
  oneOff: number // one-off costs paid this month (office move, severance)
  event: PendingEvent | null // card waiting for an answer
  weekMod: number // capacity points gained (+) or lost (-) this week
  riskBoost: number // extra error risk this month, percentage points
  eventNet: number // money from event cards this month (signed)
  eventsThisMonth: number
  goals: PortfolioGoal[]
  reputation: number // 0..100: unlocks bigger clients
  perks: PerkId[] // permanent office upgrades, in purchase order
  gear: Gear // chair and monitor level per desk
  desks: number // employee desks bought (two people may share one)
  capBonus: number // Happy Hour capacity points this month
  founderTrainings: number // courses the founder took (0..3)
  monthMod: number // capacity points the calendar takes this month (0 or negative)
  decor: DecorId[] // office decorations bought
  achievements: string[] // earned achievement ids
  tekin: boolean // Tekin Abi works here (hired for a one-off fee)
  goksel: boolean // Goksel Bey (level 4): fixed salary, simpler payroll files
  intern: number // months of the yearly internship still to run (0 = none)
  dev: DevOffice // level 5: the software office and the payroll program project
  late: LateState // late-game spending history and the rival's pressure
  branch: Branch | null // level 5: the branch office in another city
  overtime: number // this month's overtime plan (0 normal, 1 busy, 2 very busy)
  tea: number // this month's tea plan (0 normal, 1 frequent, 2 tea hour); needs Tekin Abi
  history: PortfolioReport[]
}

export function catalogEntry(id: string): CatalogClient | undefined {
  return CLIENT_CATALOG.find((entry) => entry.id === id)
}

// ------------------------------------------------------------ client terms
const x10 = (payrolls: number, complexity: number) => payrolls * complexity

export function feeFor(entry: CatalogClient, payrolls: number, raise = 0): number {
  const base = Math.round((x10(payrolls, entry.complexity) * FEE_PER_PAYROLL) / 10 / 5_000) * 5_000
  return raise === 0 ? base : Math.round((base * (100 + raise)) / 100 / 5_000) * 5_000
}

export function workloadFor(entry: CatalogClient, payrolls: number): number {
  return 1 + Math.ceil((x10(payrolls, entry.complexity) * 14) / 100)
}

export function payrollRange(entry: CatalogClient): { min: number; max: number } {
  return { min: Math.max(2, Math.ceil(entry.payrolls * 0.7)), max: Math.floor(entry.payrolls * 1.4) + 1 }
}

export function clientFee(client: Pick<PortfolioClient, 'id' | 'payrolls'> & { raise?: number }): number {
  return feeFor(catalogEntry(client.id)!, client.payrolls, client.raise ?? 0)
}

/** Chance (percent) that a client accepts a raise request of `ask` percent. */
export function raiseChance(loyalty: number, ask: number): number {
  return Math.max(5, Math.min(95, loyalty + 40 - 4 * ask))
}

export function raiseAccepted(seed: number, month: number, clientId: string, loyalty: number, ask: number): boolean {
  let hash = 0
  for (const char of clientId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return mulberry32((seed * 71 + month * 1009 + hash * 17 + ask) >>> 0)() * 100 < raiseChance(loyalty, ask)
}

/** Mean client satisfaction (50 when there are no clients yet). */
export function averageLoyalty(clients: readonly Pick<PortfolioClient, 'loyalty'>[]): number {
  return clients.length === 0 ? 50 : Math.round(clients.reduce((sum, c) => sum + c.loyalty, 0) / clients.length)
}

export function loyaltyBand(loyalty: number): 'low' | 'mid' | 'high' {
  return loyalty < 30 ? 'low' : loyalty < 65 ? 'mid' : 'high'
}

export function clientWorkload(client: Pick<PortfolioClient, 'id' | 'payrolls'>): number {
  return workloadFor(catalogEntry(client.id)!, client.payrolls)
}

export function newClient(entry: CatalogClient): PortfolioClient {
  return {
    id: entry.id,
    payrolls: entry.payrolls,
    remaining: workloadFor(entry, entry.payrolls),
    lateStreak: 0,
    late: false,
    settled: false,
    paid: 0,
    raise: 0,
    loyalty: LOYALTY_START,
    asked: false,
  }
}

// ---------------------------------------------------------- load and capacity
/** With `people` employees on `desks` desks, the first 2 × (people − desks) of them sit two to a desk. */
export function sharedPeople(people: number, desks: number): number {
  return Math.min(people, Math.max(0, 2 * (people - desks)))
}

/** Desk pieces in seating order: shared desks first, then single desks, then bought desks nobody uses yet. */
export function deskPieces(people: number, desks: number): { span: 1 | 2; people: number[] }[] {
  const doubles = Math.max(0, people - desks)
  const pieces: { span: 1 | 2; people: number[] }[] = []
  let next = 0
  for (let i = 0; i < doubles; i += 1) { pieces.push({ span: 2, people: [next, next + 1] }); next += 2 }
  while (next < people) { pieces.push({ span: 1, people: [next] }); next += 1 }
  while (pieces.length < desks) pieces.push({ span: 1, people: [] })
  return pieces
}

/** Capacity of one employee: a shared desk costs 5%, mood and traits scale the rest. */
export function employeeCapacity(portfolio: Pick<Portfolio, 'employees' | 'desks'>, employee: Employee): number {
  const pairs = mentorships(portfolio.employees)
  const mentorBonus = pairs.has(employee.id) ? MENTEE_CAPACITY : Array.from(pairs.values()).includes(employee.id) ? -MENTOR_CAPACITY : 0
  const base = employee.capacity + TRAITS[employee.trait].capacity + mentorBonus
  const index = portfolio.employees.findIndex((e) => e.id === employee.id)
  const shares = index >= 0 && index < sharedPeople(portfolio.employees.length, portfolio.desks)
  const desk = shares ? Math.floor((base * HOT_DESK_PERCENT) / 100) : base
  return Math.max(0, Math.floor((desk * moraleFactorPercent(employee.morale)) / 100))
}

/** The finished own payroll program replaces the bought Basit Bordro Programı: only the difference is new. */
export function programBonus(portfolio: Pick<Portfolio, 'dev' | 'perks'>): number {
  return (programDone(portfolio.dev) ? PROGRAM_CAPACITY - (portfolio.perks.includes('software') ? PERKS.software.capacity : 0) : 0) + moduleTotals(portfolio.dev).capacity
}

/** Nominal monthly capacity: founder plus employees. */
export function capacityOf(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'perks' | 'gear' | 'tea' | 'capBonus' | 'founderTrainings' | 'monthMod' | 'overtime'>): number {
  const base = FOUNDER_CAPACITY + TRAINING_CAPACITY * portfolio.founderTrainings + perkCapacity(portfolio.perks) + gearCapacity(portfolio.gear, portfolio.employees.length, portfolio.desks) + (portfolio.goksel ? GOKSEL_CAPACITY : 0) + programBonus(portfolio) + (portfolio.intern > 0 ? INTERN_CAPACITY : 0) + portfolio.capBonus - TEA_PLANS[portfolio.tea].capacity + portfolio.monthMod + portfolio.employees.reduce((sum, e) => sum + employeeCapacity(portfolio, e), 0)
  return base + Math.floor((base * OVERTIME_PLANS[portfolio.overtime].capacity) / 100)
}

export function salaryTotal(portfolio: Pick<Portfolio, 'employees'> & { goksel?: boolean; intern?: number; dev?: DevOffice }): number {
  return portfolio.employees.reduce((sum, e) => sum + e.salary, 0) + (portfolio.dev ? devSalaryTotal(portfolio.dev) : 0) + (portfolio.goksel ? GOKSEL_SALARY : 0) + ((portfolio.intern ?? 0) > 0 ? INTERN_PAY : 0)
}

export function workloadOf(clients: readonly Pick<PortfolioClient, 'id' | 'payrolls'>[]): number {
  return clients.reduce((sum, client) => sum + clientWorkload(client), 0)
}

/** Whole-percent utilisation of a month's workload against capacity. */
export function utilizationPercent(workload: number, capacity: number): number {
  return capacity <= 0 ? 0 : Math.round((workload / capacity) * 100)
}

export type LoadBand = 'ok' | 'tight' | 'over'

export function loadBand(percent: number): LoadBand {
  return percent > 100 ? 'over' : percent >= 85 ? 'tight' : 'ok'
}

// ---------------------------------------------------------------- errors
export const FOUNDER_ERROR_START = 12
export const FOUNDER_ERROR_MIN = 2

/** Chance (percent) that one of this person's deliveries needs correction. Experience lowers it. */
export function employeeErrorRate(employee: Employee, fatigued: boolean, mentored = false): number {
  return Math.max(2, baseErrorRate(employee, fatigued) - TRAINING_ERROR_STEP * employee.trainings - PROMOTION_ERROR * promotionsOf(employee) - (mentored ? MENTEE_ERROR : 0) + TRAITS[employee.trait].error + moraleErrorShift(employee.morale))
}

function baseErrorRate(employee: Employee, fatigued: boolean): number {
  const { tenure } = employee
  switch (employee.archetype) {
    case 'junior':
      return Math.max(6, 14 - tenure)
    case 'steady':
      return Math.max(4, 8 - Math.floor(tenure / 2))
    case 'expert':
      return Math.max(2, 4 - Math.floor(tenure / 3))
    case 'tired':
      return Math.max(4, 8 - Math.floor(tenure / 2)) + (fatigued ? 4 : 0)
  }
}

export function founderErrorRate(monthsPlayed: number, courses = 0): number {
  return Math.max(FOUNDER_ERROR_MIN, FOUNDER_ERROR_START - monthsPlayed - TRAINING_ERROR_STEP * courses)
}

/** Capacity-weighted error rate of everyone doing the work, plus a load surcharge. */
export function teamErrorRate(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'clients' | 'history' | 'perks' | 'gear' | 'tea' | 'capBonus' | 'founderTrainings' | 'monthMod' | 'overtime'>): number {
  // Overtime adds output, not headcount: error shares and load are measured against the pre-overtime
  // capacity so the plan's own risk surcharge (see errorRisk) is not diluted by the extra capacity.
  const nominal = capacityOf({ ...portfolio, overtime: 0 })
  const load = utilizationPercent(workloadOf(portfolio.clients), nominal)
  const fatigued = load > 85
  let weighted = FOUNDER_CAPACITY * founderErrorRate(portfolio.history.length, portfolio.founderTrainings)
  const mentored = mentorships(portfolio.employees)
  for (const employee of portfolio.employees) {
    weighted += employeeCapacity(portfolio, employee) * employeeErrorRate(employee, fatigued, mentored.has(employee.id))
  }
  const surcharge = load > 100 ? 4 : load >= 85 ? 2 : 0
  return Math.max(1, Math.round(weighted / nominal) + surcharge - (portfolio.goksel ? GOKSEL_ERROR : 0) - (programDone(portfolio.dev) ? PROGRAM_ERROR : 0) - moduleTotals(portfolio.dev).error)
}

/** Error risk (percent) used at month close for each delivered client. */
export function errorRisk(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'clients' | 'history' | 'riskBoost' | 'perks' | 'gear' | 'tea' | 'capBonus' | 'founderTrainings' | 'monthMod' | 'overtime'>): number {
  return Math.min(60, Math.max(0, teamErrorRate(portfolio) + portfolio.riskBoost + OVERTIME_PLANS[portfolio.overtime].risk))
}

export type RiskBand = 'low' | 'mid' | 'high'
export function riskBand(percent: number): RiskBand {
  return percent < 8 ? 'low' : percent < 14 ? 'mid' : 'high'
}

export function errorPenalty(fee: number): number {
  return Math.round((fee * ERROR_PENALTY_PERCENT) / 100 / 1_000) * 1_000
}

function errorRoll(seed: number, month: number, clientId: string, risk: number): boolean {
  let hash = 0
  for (const char of clientId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return mulberry32((seed * 53 + month * 977 + hash * 13) >>> 0)() * 100 < risk
}

/**
 * Share of nominal capacity that turns into finished work. Free up to 85%
 * load, 95% at 100% load, then a steeper slide to a floor of 80% (rework and
 * context switching).
 */
export function efficiencyPercent(loadPercent: number): number {
  if (loadPercent <= 85) return 100
  if (loadPercent <= 100) return Math.round(100 - ((loadPercent - 85) * 5) / 15)
  return Math.max(80, Math.round(95 - (loadPercent - 100) * 0.3))
}

/** Points of work the team can really finish this month. */
export function effectiveCapacity(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'clients' | 'perks' | 'gear' | 'tea' | 'capBonus' | 'founderTrainings' | 'monthMod' | 'overtime'>): number {
  // Overtime adds output, not headcount: error shares and load are measured against the pre-overtime
  // capacity so the plan's own risk surcharge (see errorRisk) is not diluted by the extra capacity.
  const nominal = capacityOf({ ...portfolio, overtime: 0 })
  const load = utilizationPercent(workloadOf(portfolio.clients), nominal)
  // "Hızlı ama yorulur" staff lose part of their capacity when the team is full.
  const lost = load > FATIGUE_LOAD_PERCENT
    ? portfolio.employees
        .filter((e) => e.archetype === 'tired')
        .reduce((sum, e) => sum + Math.floor((employeeCapacity(portfolio, e) * FATIGUE_LOSS_PERCENT) / 100), 0)
    : 0
  const base = nominal - lost
  const eff = efficiencyPercent(utilizationPercent(workloadOf(portfolio.clients), base))
  return Math.floor((base * eff) / 100)
}

/** Capacity released in week `week` (1..4); the four weeks add up exactly. */
export function weekBudget(total: number, week: number): number {
  return Math.floor((total * week) / WEEKS_PER_MONTH) - Math.floor((total * (week - 1)) / WEEKS_PER_MONTH)
}

export interface WeekPlanRow {
  week: number
  budget: number // capacity this week
  due: number // points that must be finished by the end of this week
  risk: boolean // at least one delivery misses its deadline in this simulated week
  deliveries: { clientId: string; points: number; completed: boolean; late: boolean; alreadyLate: boolean }[]
}

function weekCapacityBudget(portfolio: Portfolio): number {
  return Math.max(0, weekBudget(effectiveCapacity(portfolio), portfolio.week) + portfolio.weekMod)
}

/** The one allocator used by both the live week and the forecast. */
function allocateWeek(portfolio: Portfolio): Map<string, number> {
  let budget = weekCapacityBudget(portfolio)
  const order = portfolio.clients
    .map((client, index) => ({ client, index }))
    .sort((a, b) => {
      const pa = a.client.id === portfolio.priorityId ? 0 : 1
      const pb = b.client.id === portfolio.priorityId ? 0 : 1
      if (pa !== pb) return pa - pb
      const da = catalogEntry(a.client.id)!.deadline
      const db = catalogEntry(b.client.id)!.deadline
      return da !== db ? da - db : a.index - b.index
    })
  const taken = new Map<string, number>()
  for (const { client } of order) {
    const points = client.settled ? 0 : Math.min(client.remaining, budget)
    taken.set(client.id, points)
    budget -= points
  }
  return taken
}

/** Remaining weeks of the month, simulated with the same allocation as work. */
export function weekPlan(portfolio: Portfolio, priorityId: string | null = portfolio.priorityId): WeekPlanRow[] {
  const rows: WeekPlanRow[] = []
  let clients = portfolio.clients.map((client) => ({ ...client }))
  for (let week = portfolio.week; week <= WEEKS_PER_MONTH; week += 1) {
    const sim = {
      ...portfolio,
      clients,
      week,
      weekMod: week === portfolio.week ? portfolio.weekMod : 0,
      priorityId,
    }
    const budget = weekCapacityBudget(sim)
    const due = clients
      .filter((client) => !client.settled && !client.late && catalogEntry(client.id)!.deadline === week)
      .reduce((sum, client) => sum + client.remaining, 0)
    const result = applyWeek(sim)
    const completed = new Set(result.collectedNow.map((item) => item.id))
    const late = new Set(result.newlyLate)
    const allocations = new Map(result.done.map((item) => [item.id, item.points]))
    const deliveries = clients.map((client) => ({
      clientId: client.id,
      points: allocations.get(client.id) ?? 0,
      completed: completed.has(client.id),
      late: late.has(client.id),
      alreadyLate: client.late,
    }))
    clients = result.portfolio.clients
    rows.push({ week, budget, due, risk: result.newlyLate.length > 0, deliveries })
  }
  return rows
}

// ---------------------------------------------------------------- offers
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function seedFromText(text: string): number {
  let hash = 2166136261
  for (const char of text) {
    hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619) >>> 0
  }
  return hash % 100_000
}

/** Deterministic offers for a month: a seeded shuffle of clients not already signed. */
export function offersFor(
  seed: number,
  month: number,
  activeIds: readonly string[],
  reputation: number = REPUTATION_MAX,
  perks: readonly PerkId[] = [],
  level: OfficeLevel = 2,
  satisfaction = 50,
  extra = 0,
): string[] {
  const rand = mulberry32((seed * 7919 + month * 104_729) >>> 0)
  const pool = CLIENT_CATALOG
    .filter((entry) => !activeIds.includes(entry.id) && minReputationFor(entry.payrolls) <= reputation && (entry.minLevel ?? 1) <= level)
    .map((entry) => entry.id)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  if (level >= 3) {
    // Bigger clients and the smaller ones take turns, so the top floors are not flooded with corner shops.
    const top = pool.filter((id) => (catalogEntry(id)!.minLevel ?? 1) >= level - 1)
    const rest = pool.filter((id) => (catalogEntry(id)!.minLevel ?? 1) < level - 1)
    pool.length = 0
    for (let i = 0; i < Math.max(top.length, rest.length); i += 1) { if (top[i]) pool.push(top[i]); if (rest[i]) pool.push(rest[i]) }
  }
  const selected = pool.slice(0, Math.min(MAX_OFFERS, offerCountFor(reputation, perks, level, rand(), satisfaction) + extra))
  if (month === 3 && selected.length > 0) {
    // The second played month is the first deliberate portfolio comparison:
    // keep two eligible offers with different deadlines on the board.
    const firstDeadline = catalogEntry(selected[0])!.deadline
    const alternative = pool.find((id) => catalogEntry(id)!.deadline !== firstDeadline)
    if (alternative && !selected.some((id) => catalogEntry(id)!.deadline !== firstDeadline)) {
      if (selected.length < 2) selected.push(alternative)
      else selected[1] = alternative
    }
  }
  return selected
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
    out.push({ id: `c${month}-${i}`, name, archetype: archetype.id, capacity, salary, trait })
  }
  return out
}

export function candidateRange(archetype: ArchetypeId): { capMin: number; capMax: number; salMin: number; salMax: number } {
  const a = ARCHETYPES[archetype]
  const spread = archetype === 'junior' ? 1 : 2
  return { capMin: a.capacity - spread, capMax: a.capacity + spread, salMin: Math.floor(a.salary * 0.9), salMax: Math.ceil(a.salary * 1.1) }
}

/** Three goals for a month, drawn deterministically from the ones that make sense right now. */
export function goalsFor(seed: number, month: number, clientCount: number, level: OfficeLevel, cash: number): PortfolioGoal[] {
  const pool: PortfolioGoal[] = [
    { id: 'ontime', target: 0 },
    { id: 'load', target: 0 },
    { id: 'cash', target: Math.max(0, cash) + GOAL_CASH_STEP },
    { id: 'noerror', target: 0 },
  ]
  if (clientCount < MAX_CLIENTS[level]) pool.push({ id: 'clients', target: clientCount + 1 })
  const rand = mulberry32((seed * 211 + month * 37) >>> 0)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, GOALS_PER_MONTH)
}

export function createPortfolio(seed: number, month: number, cash: number, firstClientId = 'mavi-firin'): Portfolio {
  const clients = [newClient(catalogEntry(firstClientId) ?? catalogEntry('mavi-firin')!)]
  return {
    level: 1,
    week: 1,
    priorityId: null,
    clients,
    offerIds: offersFor(seed, month, clients.map((client) => client.id), REPUTATION_START),
    employees: [],
    candidates: candidatesFor(seed, month, []),
    seed,
    collected: 0,
    oneOff: 0,
    event: null,
    weekMod: 0,
    riskBoost: 0,
    eventNet: 0,
    eventsThisMonth: 0,
    goals: goalsFor(seed, month, clients.length, 1, cash),
    reputation: REPUTATION_START,
    perks: [],
    gear: { ...NO_GEAR },
    desks: 0,
    capBonus: 0,
    founderTrainings: 0,
    monthMod: calendarMod(month),
    decor: [],
    achievements: [],
    tekin: false,
    goksel: false,
    intern: 0,
    dev: NO_DEV,
    late: NO_LATE,
    branch: null,
    tea: 0,
    overtime: 0,
    history: [],
  }
}

// ---------------------------------------------------------------- week
export interface WeekResult {
  portfolio: Portfolio
  done: { id: string; points: number }[]
  collectedNow: { id: string; paid: number; late: boolean }[]
  newlyLate: string[]
}

export function latePay(fee: number): number {
  return fee - Math.floor((fee * LATE_DISCOUNT_PERCENT) / 100)
}

/** Fee actually earned: full when delivered on time, otherwise the discounted share of the finished work. */
export function payFor(fee: number, workload: number, done: number, late: boolean): number {
  if (!late) return fee
  return done >= workload ? latePay(fee) : Math.floor((latePay(fee) * done) / workload)
}

/**
 * Spend one week of capacity (priority client first, then earliest pay day,
 * then list order), collect finished invoices and flag missed deadlines.
 */
export function applyWeek(portfolio: Portfolio): WeekResult {
  const week = portfolio.week
  const taken = allocateWeek(portfolio)

  const collectedNow: WeekResult['collectedNow'] = []
  const newlyLate: string[] = []
  let collected = portfolio.collected
  const clients = portfolio.clients.map((client) => {
    const next = { ...client, remaining: client.remaining - (taken.get(client.id) ?? 0) }
    if (next.settled) return next
    const deadline = catalogEntry(next.id)!.deadline
    if (next.remaining === 0) {
      const fee = clientFee(next)
      next.settled = true
      next.paid = next.late ? latePay(fee) : fee
      collected += next.paid
      collectedNow.push({ id: next.id, paid: next.paid, late: next.late })
    } else if (week >= deadline && !next.late) {
      next.late = true
      newlyLate.push(next.id)
    }
    return next
  })
  return {
    portfolio: { ...portfolio, clients, collected },
    done: portfolio.clients.map((client) => ({ id: client.id, points: taken.get(client.id) ?? 0 })).filter((row) => row.points > 0),
    collectedNow,
    newlyLate,
  }
}

// ---------------------------------------------------------------- month close
export interface CloseResult {
  report: PortfolioReport
  survivors: PortfolioClient[]
  reputation: number // after this month
  employees: Employee[] // with this month's morale change applied
}

export function closeMonth(
  portfolio: Portfolio,
  month: number,
  startingCash: number,
): CloseResult {
  let founderExpense: number
  const lines: ReportLine[] = []
  const survivors: PortfolioClient[] = []
  const departed: string[] = []
  const risk = errorRisk(portfolio)
  for (const client of portfolio.clients) {
    const entry = catalogEntry(client.id)!
    const fee = clientFee(client)
    const workload = workloadFor(entry, client.payrolls)
    const done = workload - client.remaining
    const late = client.late || client.remaining > 0
    const paid = client.settled ? client.paid : payFor(fee, workload, done, late)
    const penalty = done > 0 && errorRoll(portfolio.seed, month, client.id, risk) ? errorPenalty(fee) : 0
    lines.push({ clientId: client.id, payrolls: client.payrolls, fee, done, paid, late, penalty })
    const streak = late ? client.lateStreak + 1 : 0
    const loyalty = Math.max(0, Math.min(100, client.loyalty + (late ? -12 : 4) + (penalty > 0 ? -8 : 0) - 2 + moduleTotals(portfolio.dev).loyalty - rivalLoss(portfolio.late)))
    if (streak >= 2 || loyalty <= LOYALTY_LEAVE) departed.push(client.id)
    else survivors.push({ ...client, lateStreak: streak, loyalty, late, settled: true, paid })
  }
  const income = lines.reduce((sum, line) => sum + line.paid, 0)
  const penalty = lines.reduce((sum, line) => sum + line.penalty, 0)
  const rent = indexed(RENT[portfolio.level], month)
  founderExpense = indexed(FOUNDER_LIVING, month)
  const salary = salaryTotal(portfolio)
  const moveCost = portfolio.oneOff
  const expenses = rent + founderExpense + salary + moveCost
  const capacity = capacityOf(portfolio)
  const workload = workloadOf(portfolio.clients)
  const extra = portfolio.eventNet + devLicence(portfolio.dev) + (portfolio.branch ? branchResult(portfolio.branch, month).net : 0) // event money plus the program's licence income
  const beforeBonus = startingCash + income + extra - penalty - expenses
  const goals: GoalResult[] = portfolio.goals.map((goal) => ({
    ...goal,
    met:
      goal.id === 'ontime' ? lines.length > 0 && lines.every((line) => !line.late) :
      goal.id === 'load' ? (() => { const u = utilizationPercent(workload, capacity); return u >= 85 && u <= 100 })() :
      goal.id === 'cash' ? beforeBonus >= goal.target :
      goal.id === 'clients' ? survivors.length >= goal.target :
      lines.length > 0 && penalty === 0,
  }))
  const goalBonus = goals.reduce((sum, goal) => sum + (goal.met ? GOAL_REWARD[goal.id] : 0), 0)
  const net = income + extra + goalBonus - penalty - expenses
  return {
    survivors,
    employees: nextEmployees(portfolio, lines.some((line) => line.late), utilizationPercent(workloadOf(portfolio.clients), capacityOf(portfolio))),
    reputation: clampReputation(portfolio.reputation + reputationDelta(lines, departed.length)),
    report: {
      month,
      lines,
      departed,
      income,
      rent,
      founder: founderExpense,
      salary,
      moveCost,
      expenses,
      eventNet: extra,
      goalBonus,
      goals,
      penalty,
      net,
      startingCash,
      endingCash: startingCash + net,
      capacity,
      workload,
    },
  }
}

/** Month-end morale: lateness, load, tea breaks, crowded desks and cheerful colleagues move everyone a little. */
export function nextEmployees(portfolio: Portfolio, anyLate: boolean, load: number): Employee[] {
  const cheerful = (id: string) => portfolio.employees.filter((e) => e.id !== id && e.trait === 'cheerful' && e.morale >= 50).length
  const shared = sharedPeople(portfolio.employees.length, portfolio.desks)
  const mentees = mentorships(portfolio.employees)
  return portfolio.employees.map((e, index) => {
    const crowded = index < shared
    const bad = -OVERTIME_PLANS[portfolio.overtime].morale + (anyLate ? -5 : 2) + (load > 100 ? -5 : load > 85 ? -2 : load <= 70 ? 1 : 0) + (crowded ? -1 : 0) + (e.trait === 'ambitious' ? -1 : 0)
    const good = TEA_PLANS[portfolio.tea].morale + (portfolio.capBonus > 0 ? 3 : 0) + cheerful(e.id) + (mentees.has(e.id) ? MENTEE_MORALE : 0)
    return { ...e, morale: clampMorale(e.morale + moraleShift(e.trait, bad) + good) }
  })
}

export interface PayrollChange {
  id: string
  from: number
  to: number
}

/** Fresh month: payroll counts drift a little, full workloads, new offers, no priority. */
export function startMonth(portfolio: Portfolio, month: number, cash: number): { portfolio: Portfolio; changes: PayrollChange[] } {
  const rand = mulberry32((portfolio.seed * 31 + month * 7_654_321) >>> 0)
  const changes: PayrollChange[] = []
  const clients = portfolio.clients.map((client) => {
    const entry = catalogEntry(client.id)!
    const { min, max } = payrollRange(entry)
    let payrolls = client.payrolls
    if (rand() < 0.25) {
      const step = rand() < 0.5 ? -1 : 1
      payrolls = Math.min(max, Math.max(min, payrolls + step))
    }
    if (payrolls !== client.payrolls) changes.push({ id: client.id, from: client.payrolls, to: payrolls })
    return {
      ...client,
      payrolls,
      remaining: workloadFor(entry, payrolls),
      late: false,
      settled: false,
      paid: 0,
      asked: false,
    }
  })
  const employees = portfolio.employees.map((employee) => {
    const tenure = employee.tenure + 1
    const grows = employee.archetype === 'junior' && (tenure === 2 || tenure === 4)
    return { ...employee, tenure, capacity: grows ? employee.capacity + 3 : employee.capacity }
  })
  return {
    changes,
    portfolio: {
      ...portfolio,
      employees,
      candidates: candidatesFor(portfolio.seed, month, employees.map((e) => e.name)),
      week: 1,
      priorityId: null,
      clients,
      offerIds: offersFor(portfolio.seed, month, clients.map((client) => client.id), portfolio.reputation, portfolio.perks, portfolio.level, averageLoyalty(clients), fairBonus(portfolio.late, month)),
      collected: 0,
      oneOff: 0,
      capBonus: 0,
      tea: 0,
      overtime: 0,
      intern: Math.max(0, portfolio.intern - 1),
      dev: advanceDev(portfolio.dev),
      late: { ...portfolio.late, rival: nextRival(portfolio.late.rival, portfolio.level) },
      branch: portfolio.branch ? advanceBranch(portfolio.branch, portfolio.seed, month) : null,
      monthMod: calendarMod(month),
      event: null,
      weekMod: 0,
      riskBoost: 0,
      eventNet: 0,
      eventsThisMonth: 0,
      goals: goalsFor(portfolio.seed, month, clients.length, portfolio.level, cash),
    },
  }
}

// ---------------------------------------------------------------- level up
export interface UpgradeStatus {
  target: 2 | 3 | 4 | 5 | null // the office this one can grow into
  spec: UpgradeSpec | null
  clientsOk: boolean
  cashOk: boolean
  onTimeOk: boolean
  reputationOk: boolean
  ready: boolean
}

export function upgradeStatus(portfolio: Portfolio, cash: number): UpgradeStatus {
  const target = portfolio.level >= 5 ? null : ((portfolio.level + 1) as 2 | 3 | 4 | 5)
  const spec = target ? UPGRADES[target] : null
  const last = portfolio.history[portfolio.history.length - 1]
  const clientsOk = spec !== null && portfolio.clients.length >= spec.clients
  const cashOk = spec !== null && cash >= spec.cash
  const onTimeOk = last !== undefined && last.lines.length > 0 && last.lines.every((line) => !line.late)
  const reputationOk = spec !== null && portfolio.reputation >= spec.reputation
  return { target, spec, clientsOk, cashOk, onTimeOk, reputationOk, ready: target !== null && clientsOk && cashOk && onTimeOk && reputationOk }
}

// ---------------------------------------------------------------- validation
function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value)
  return actual.length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
}

export type PortfolioValidation = { ok: true; portfolio: Portfolio } | { ok: false; reason: string }

const bad = (reason: string): PortfolioValidation => ({ ok: false, reason })

export function validatePortfolio(value: unknown): PortfolioValidation {
  if (
    !isObj(value) ||
    !exactKeys(value, ['level', 'week', 'priorityId', 'clients', 'offerIds', 'employees', 'candidates', 'seed', 'collected', 'oneOff', 'event', 'weekMod', 'riskBoost', 'eventNet', 'eventsThisMonth', 'goals', 'reputation', 'perks', 'gear', 'desks', 'capBonus', 'founderTrainings', 'monthMod', 'decor', 'achievements', 'tekin', 'goksel', 'intern', 'dev', 'late', 'branch', 'tea', 'overtime', 'history'])
  ) {
    return bad('Portföy bilgisi geçersiz.')
  }
  if (value.level !== 1 && value.level !== 2 && value.level !== 3 && value.level !== 4 && value.level !== 5) return bad('Ofis seviyesi geçersiz.')
  const level = value.level
  if (!isInt(value.week) || value.week < 1 || value.week > WEEKS_PER_MONTH) return bad('Hafta bilgisi geçersiz.')
  if (!Array.isArray(value.employees) || value.employees.length > SEATS[value.level]) return bad('Ekip bilgisi geçersiz.')
    const people = new Set<string>()
  const personCheck = (raw: unknown, withTenure: boolean): boolean => {
    if (!isObj(raw) || !exactKeys(raw, withTenure ? ['id', 'name', 'archetype', 'capacity', 'salary', 'trait', 'tenure', 'trainings', 'morale', 'level'] : ['id', 'name', 'archetype', 'capacity', 'salary', 'trait'])) return false
    if (typeof raw.id !== 'string' || raw.id.length === 0 || raw.id.length > 24 || people.has(`${withTenure}:${raw.id}`)) return false
    people.add(`${withTenure}:${raw.id}`)
    if (typeof raw.name !== 'string' || raw.name.length === 0 || raw.name.length > 24) return false
    if (typeof raw.archetype !== 'string' || !(raw.archetype in ARCHETYPES)) return false
    const range = candidateRange(raw.archetype as ArchetypeId)
    const growthAllowance = withTenure ? (raw.archetype === 'junior' ? 6 : 0) + TRAINING_CAPACITY * MAX_TRAININGS + 3 * 4 : 0
    if (!isInt(raw.capacity) || raw.capacity < range.capMin || raw.capacity > range.capMax + growthAllowance) return false
    if (!isInt(raw.salary) || raw.salary < range.salMin || raw.salary > Math.ceil(range.salMax * (withTenure ? 2 : 1))) return false
    if (!isTraitId(raw.trait)) return false
    if (withTenure && (!isInt(raw.level) || raw.level < 1 || raw.level > MAX_LEVEL)) return false
    return !withTenure || (isInt(raw.morale) && raw.morale >= 0 && raw.morale <= 100 && isInt(raw.tenure) && raw.tenure >= 0 && raw.tenure < 10_000 && isInt(raw.trainings) && raw.trainings >= 0 && raw.trainings <= MAX_TRAININGS)
  }
  for (const raw of value.employees as unknown[]) if (!personCheck(raw, true)) return bad('Çalışan kaydı geçersiz.')
  if (!Array.isArray(value.candidates) || value.candidates.length > CANDIDATES_PER_MONTH) return bad('Aday listesi geçersiz.')
  for (const raw of value.candidates as unknown[]) if (!personCheck(raw, false)) return bad('Aday kaydı geçersiz.')
  if (!isInt(value.seed) || value.seed < 0) return bad('Portföy tohumu geçersiz.')
  if (!isInt(value.collected) || value.collected < 0) return bad('Aylık tahsilat geçersiz.')
  if (!isInt(value.oneOff) || value.oneOff < 0) return bad('Tek seferlik gider geçersiz.')
  if (!isInt(value.reputation) || value.reputation < 0 || value.reputation > REPUTATION_MAX) return bad('İtibar değeri geçersiz.')
  if (!isValidPerkList(value.perks)) return bad('Ofis yatırımları geçersiz.')
  if (!isInt(value.desks) || value.desks < 0 || value.desks > SEATS[level]) return bad('Masa sayısı geçersiz.')
  if (!isValidGear(value.gear, value.desks)) return bad('Masa ekipmanı geçersiz.')
  if (!isInt(value.capBonus) || (value.capBonus !== 0 && value.capBonus !== HAPPY_HOUR_POINTS)) return bad('Happy Hour değeri geçersiz.')
  if (!isInt(value.monthMod) || value.monthMod > 0 || value.monthMod < MONTH_MOD_MIN) return bad('Takvim etkisi geçersiz.')
  if (!isValidDecorList(value.decor)) return bad('Ofis dekoru geçersiz.')
  if (!isValidAchievementList(value.achievements)) return bad('Başarım listesi geçersiz.')
  if (typeof value.tekin !== 'boolean' || (value.tekin && level < 2)) return bad('Tekin Abi durumu geçersiz.')
  if (typeof value.goksel !== 'boolean' || (value.goksel && level < 4)) return bad('Göksel Bey durumu geçersiz.')
  if (!isInt(value.intern) || value.intern < 0 || value.intern > 3 || (value.intern > 0 && level < 3)) return bad('Staj bilgisi geçersiz.')
  if (!isValidDevOffice(value.dev, level)) return bad('Yazılım ofisi bilgisi geçersiz.')
  if (!isValidLate(value.late, level)) return bad('Geç oyun kaydı geçersiz.')
  if (!isValidBranch(value.branch, level)) return bad('Şube ofisi bilgisi geçersiz.')
  if (!isInt(value.overtime) || value.overtime < 0 || value.overtime > MAX_OVERTIME) return bad('Mesai planı geçersiz.')
  if (!isInt(value.tea) || value.tea < 0 || value.tea > MAX_TEA || (value.tea > 0 && !value.tekin)) return bad('Çay planı geçersiz.')
  if (!isInt(value.founderTrainings) || value.founderTrainings < 0 || value.founderTrainings > MAX_TRAININGS) return bad('Kurucu eğitimi geçersiz.')
  if (!isInt(value.weekMod) || value.weekMod > WEEK_MOD_MAX || value.weekMod < WEEK_MOD_MIN) return bad('Hafta kapasite değişimi geçersiz.')
  if (!isInt(value.riskBoost) || value.riskBoost < 0 || value.riskBoost > RISK_BOOST_MAX) return bad('Hata riski artışı geçersiz.')
  if (!isInt(value.eventNet) || Math.abs(value.eventNet) > 100_000_000) return bad('Olay geliri geçersiz.')
  if (!isInt(value.eventsThisMonth) || value.eventsThisMonth < 0 || value.eventsThisMonth > MAX_EVENTS_PER_MONTH) return bad('Olay sayacı geçersiz.')
  if (value.event !== null && !isPendingEvent(value.event)) return bad('Olay kartı geçersiz.')
  if (!Array.isArray(value.goals) || value.goals.length > GOALS_PER_MONTH) return bad('Hedef listesi geçersiz.')
  const goalIds = new Set<string>()
  for (const goal of value.goals as unknown[]) {
    if (!isPortfolioGoal(goal) || goalIds.has(goal.id)) return bad('Hedef kaydı geçersiz.')
    goalIds.add(goal.id)
  }

  if (!Array.isArray(value.clients) || value.clients.length > MAX_CLIENTS[level]) return bad('Müşteri listesi geçersiz.')
  const ids = new Set<string>()
  let paidSum = 0
  for (const raw of value.clients as unknown[]) {
    if (!isObj(raw) || !exactKeys(raw, ['id', 'payrolls', 'remaining', 'lateStreak', 'late', 'settled', 'paid', 'raise', 'loyalty', 'asked'])) {
      return bad('Müşteri kaydı geçersiz.')
    }
    const entry = typeof raw.id === 'string' ? catalogEntry(raw.id) : undefined
    if (!entry || ids.has(entry.id)) return bad('Müşteri kimliği geçersiz veya tekrarlı.')
    ids.add(entry.id)
    const { min, max } = payrollRange(entry)
    if (!isInt(raw.payrolls) || raw.payrolls < min || raw.payrolls > max) return bad('Bordro sayısı geçersiz.')
    if (!isInt(raw.remaining) || raw.remaining < 0 || raw.remaining > workloadFor(entry, raw.payrolls)) return bad('Kalan iş yükü geçersiz.')
    if (raw.lateStreak !== 0 && raw.lateStreak !== 1) return bad('Gecikme sayacı geçersiz.')
    if (typeof raw.late !== 'boolean' || typeof raw.settled !== 'boolean') return bad('Müşteri durumu geçersiz.')
    if (!isInt(raw.raise) || raw.raise < 0 || raw.raise > MAX_RAISE) return bad('Zam oranı geçersiz.')
    if (!isInt(raw.loyalty) || raw.loyalty < 0 || raw.loyalty > 100) return bad('Müşteri memnuniyeti geçersiz.')
    if (typeof raw.asked !== 'boolean') return bad('Zam pazarlığı durumu geçersiz.')
    if (!isInt(raw.paid) || raw.paid < 0 || raw.paid > feeFor(entry, raw.payrolls, raw.raise)) return bad('Tahsilat tutarı geçersiz.')
    if (!raw.settled && raw.paid !== 0) return bad('Tahsilat durumu tutarsız.')
    paidSum += raw.paid
  }
  if (paidSum > value.collected) return bad('Tahsilat toplamı tutarsız.')
  if (value.priorityId !== null && (typeof value.priorityId !== 'string' || !ids.has(value.priorityId))) {
    return bad('Öncelik seçimi geçersiz.')
  }
  if (!Array.isArray(value.offerIds) || value.offerIds.length > MAX_OFFERS) return bad('Teklif listesi geçersiz.')
  const offerSeen = new Set<string>()
  for (const id of value.offerIds as unknown[]) {
    if (typeof id !== 'string' || !catalogEntry(id) || ids.has(id) || offerSeen.has(id)) return bad('Teklif kimliği geçersiz.')
    offerSeen.add(id)
  }

  if (value.event !== null) {
    const ev = value.event as PendingEvent
    if (ev.clientId !== null && !catalogEntry(ev.clientId)) return bad('Olay müşterisi geçersiz.')
    if (ev.employeeId !== null && !(value.employees as { id: string }[]).some((e) => e.id === ev.employeeId)) return bad('Olay çalışanı geçersiz.')
  }

  if (!Array.isArray(value.history) || value.history.length > MAX_HISTORY) return bad('Dönem geçmişi geçersiz.')
  let previousMonth = 0
  for (const raw of value.history as unknown[]) {
    if (
      !isObj(raw) ||
      !exactKeys(raw, ['month', 'lines', 'departed', 'income', 'rent', 'founder', 'salary', 'moveCost', 'expenses', 'eventNet', 'goalBonus', 'goals', 'penalty', 'net', 'startingCash', 'endingCash', 'capacity', 'workload'])
    ) {
      return bad('Dönem raporu geçersiz.')
    }
    if (!isInt(raw.month) || raw.month <= previousMonth) return bad('Dönem sırası geçersiz.')
    previousMonth = raw.month
    if (!Array.isArray(raw.lines) || !Array.isArray(raw.departed)) return bad('Dönem raporu satırları geçersiz.')
    let income = 0
    let penaltySum = 0
    for (const line of raw.lines as unknown[]) {
      if (!isObj(line) || !exactKeys(line, ['clientId', 'payrolls', 'fee', 'done', 'paid', 'late', 'penalty'])) return bad('Rapor satırı geçersiz.')
      const entry = typeof line.clientId === 'string' ? catalogEntry(line.clientId) : undefined
      if (!entry || !isInt(line.payrolls) || typeof line.late !== 'boolean') return bad('Rapor satırı geçersiz.')
      // The fee is the catalog price plus whatever raise the client had agreed to (0..MAX_RAISE).
      const fee = typeof line.fee === 'number' && Array.from({ length: MAX_RAISE + 1 }, (_, r) => feeFor(entry, line.payrolls as number, r)).includes(line.fee) ? line.fee : -1
      const workload = workloadFor(entry, line.payrolls)
      if (line.fee !== fee || !isInt(line.done) || line.done < 0 || line.done > workload) return bad('Rapor satırı ilerlemesi geçersiz.')
      if (!line.late && line.done !== workload) return bad('Zamanında satır tamamlanmış olmalı.')
      if (line.paid !== payFor(fee, workload, line.done, line.late)) return bad('Rapor satırı tutarı geçersiz.')
      if (line.penalty !== 0 && (line.penalty !== errorPenalty(fee) || line.done === 0)) return bad('Hata telafisi tutarı geçersiz.')
      income += line.paid as number
      penaltySum += line.penalty as number
    }
    for (const id of raw.departed as unknown[]) {
      if (typeof id !== 'string' || !catalogEntry(id)) return bad('Ayrılan müşteri geçersiz.')
    }
    if (!Array.isArray(raw.goals) || raw.goals.length > GOALS_PER_MONTH || !raw.goals.every(isGoalResult)) return bad('Rapor hedefleri geçersiz.')
    const expectedBonus = (raw.goals as GoalResult[]).reduce((sum, goal) => sum + (goal.met ? GOAL_REWARD[goal.id] : 0), 0)
    if (!isInt(raw.eventNet) || !isInt(raw.goalBonus) || !isInt(raw.penalty)) return bad('Dönem raporu tutarları geçersiz.')
    if (
      !isInt(raw.income) || !isInt(raw.rent) || !isInt(raw.founder) || !isInt(raw.salary) || !isInt(raw.moveCost) ||
      !isInt(raw.expenses) || !isInt(raw.net) || !isInt(raw.startingCash) || !isInt(raw.endingCash) ||
      !isInt(raw.capacity) || !isInt(raw.workload)
    ) return bad('Dönem raporu tutarları geçersiz.')
    if (
      raw.income !== income ||
      raw.expenses !== raw.rent + raw.founder + raw.salary + raw.moveCost ||
      raw.goalBonus !== expectedBonus ||
      raw.penalty !== penaltySum ||
      raw.net !== income + raw.eventNet + raw.goalBonus - raw.penalty - raw.expenses ||
      raw.endingCash !== raw.startingCash + raw.net
    ) {
      return bad('Dönem raporu aritmetiği tutarsız.')
    }
  }
  return { ok: true, portfolio: value as unknown as Portfolio }
}

/**
 * Saves written by the first portfolio release (no `level`) become a fresh
 * level-1 portfolio. Progress inside that month and old reports are not kept.
 */
export function isLegacyPortfolio(value: unknown): boolean {
  return isObj(value) && !Object.prototype.hasOwnProperty.call(value, 'level')
}

export function upgradeLegacyPortfolio(value: Record<string, unknown>, month: number, cash = 0): Portfolio {
  const seed = isInt(value.seed) && value.seed >= 0 ? value.seed : 0
  const oldClients = Array.isArray(value.clients) ? (value.clients as unknown[]) : []
  const clients: PortfolioClient[] = []
  for (const raw of oldClients) {
    const entry = isObj(raw) && typeof raw.id === 'string' ? catalogEntry(raw.id) : undefined
    if (entry && !clients.some((client) => client.id === entry.id)) clients.push(newClient(entry))
  }
  const base: Portfolio = {
    level: 1,
    week: 1,
    priorityId: null,
    clients: clients.slice(0, MAX_CLIENTS[1]),
    offerIds: [],
    employees: [],
    candidates: candidatesFor(seed, month, []),
    seed,
    collected: 0,
    oneOff: 0,
    event: null,
    weekMod: 0,
    riskBoost: 0,
    eventNet: 0,
    eventsThisMonth: 0,
    goals: goalsFor(seed, month, clients.length, 1, cash),
    reputation: 30,
    perks: [],
    gear: { ...NO_GEAR },
    desks: 0,
    capBonus: 0,
    founderTrainings: 0,
    monthMod: calendarMod(month),
    decor: [],
    achievements: [],
    tekin: false,
    goksel: false,
    intern: 0,
    dev: NO_DEV,
    late: NO_LATE,
    branch: null,
    tea: 0,
    overtime: 0,
    history: [],
  }
  return { ...base, offerIds: offersFor(seed, month, base.clients.map((client) => client.id), base.reputation) }
}

/** Second-release portfolios (`staff` 0/1, no employee list) get a generic employee instead of the flag. */
export function hasStaffFlag(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'staff') && !Object.prototype.hasOwnProperty.call(value, 'employees')
}

export function upgradeStaffFlag(value: Record<string, unknown>, month: number): Record<string, unknown> {
  const { staff, ...rest } = value
  const seed = isInt(value.seed) && value.seed >= 0 ? value.seed : 0
  const legacyHire: Employee = { id: 'e-legacy', name: 'Operasyon uzmanı', archetype: 'steady', capacity: 34, salary: 120_000, trait: 'steady', tenure: 0, trainings: 0, morale: MORALE_START, level: 2 }
  const employees = staff === 1 && value.level === 2 ? [legacyHire] : []
  return { ...rest, employees, candidates: candidatesFor(seed, month, employees.map((e) => e.name)) }
}

/** Portfolios from before event cards and goals: add the new fields and zero the new report columns. */
export function lacksEventFields(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'employees') && !Object.prototype.hasOwnProperty.call(value, 'goals')
}

export function upgradeEventFields(value: Record<string, unknown>, month: number, cash: number): Record<string, unknown> {
  const seed = isInt(value.seed) && value.seed >= 0 ? value.seed : 0
  const level = value.level === 2 || value.level === 3 || value.level === 4 ? value.level : 1
  const clientCount = Array.isArray(value.clients) ? value.clients.length : 0
  const history = Array.isArray(value.history)
    ? (value.history as Record<string, unknown>[]).map((report) => ({
        ...report,
        eventNet: 0,
        goalBonus: 0,
        goals: [],
        penalty: 0,
        lines: Array.isArray(report.lines)
          ? (report.lines as Record<string, unknown>[]).map((line) => ({ ...line, penalty: 0 }))
          : report.lines,
      }))
    : value.history
  return {
    ...value,
    event: null,
    weekMod: 0,
    riskBoost: 0,
    eventNet: 0,
    eventsThisMonth: 0,
    goals: goalsFor(seed, month, clientCount, level, cash),
    history,
  }
}

/** Portfolios from before investments: start with neutral reputation, no perks, untrained staff. */
export function lacksShopFields(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'goals') && !Object.prototype.hasOwnProperty.call(value, 'reputation')
}

export function upgradeShopFields(value: Record<string, unknown>): Record<string, unknown> {
  const employees = Array.isArray(value.employees)
    ? (value.employees as Record<string, unknown>[]).map((employee) => ({ ...employee, trainings: 0 }))
    : value.employees
  return { ...value, employees, reputation: 30, perks: [], capBonus: 0, founderTrainings: 0 }
}

/** Portfolios from before the calendar: no decor or achievements, this month's calendar load applied. */
export function lacksCalendarFields(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'reputation') && !Object.prototype.hasOwnProperty.call(value, 'monthMod')
}

export function upgradeCalendarFields(value: Record<string, unknown>, month: number): Record<string, unknown> {
  return { ...value, monthMod: calendarMod(month), decor: [], achievements: [] }
}

/** Portfolios from before client loyalty and Tekin Abi's hiring fee. Tekin stays for offices that already had him. */
export function lacksLoyaltyFields(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'monthMod') && !Object.prototype.hasOwnProperty.call(value, 'tekin')
}

export function upgradeLoyaltyFields(value: Record<string, unknown>): Record<string, unknown> {
  const clients = Array.isArray(value.clients)
    ? (value.clients as Record<string, unknown>[]).map((client) => ({ ...client, raise: 0, loyalty: LOYALTY_START, asked: false }))
    : value.clients
  return { ...value, clients, tekin: value.level === 2 || value.level === 3 }
}

/** Portfolios from before per-desk gear: the old chair and monitor perks move to the founder's desk. */
export function lacksGearField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'tekin') && !Object.prototype.hasOwnProperty.call(value, 'gear')
}

export function upgradeGearField(value: Record<string, unknown>): Record<string, unknown> {
  const perks = Array.isArray(value.perks) ? (value.perks as string[]) : []
  const founder = perks.includes('monitor') ? 2 : perks.includes('ergo') ? 1 : 0
  return { ...value, perks: perks.filter((id) => id !== 'ergo' && id !== 'monitor'), gear: { founder, d1: 0, d2: 0 } }
}

/** Portfolios from before traits, morale and tea breaks: every person gets a stable trait and neutral morale. */
export function lacksMoraleFields(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'gear') && !Object.prototype.hasOwnProperty.call(value, 'tea')
}

export function upgradeMoraleFields(value: Record<string, unknown>): Record<string, unknown> {
  const withTrait = (list: unknown, extra: Record<string, unknown>) =>
    Array.isArray(list) ? (list as Record<string, unknown>[]).map((p) => ({ ...p, trait: traitForName(String(p.name)), ...extra })) : list
  return { ...value, employees: withTrait(value.employees, { morale: MORALE_START }), candidates: withTrait(value.candidates, {}), tea: 0 }
}

/** Portfolios from before purchasable desks: the old free desks (1 at level 2, 2 at level 3) become bought ones. */
export function lacksDesksField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'tea') && !Object.prototype.hasOwnProperty.call(value, 'desks')
}

export function upgradeDesksField(value: Record<string, unknown>): Record<string, unknown> {
  const people = Array.isArray(value.employees) ? value.employees.length : 0
  const old = value.level === 3 ? 2 : value.level === 2 ? 1 : 0
  const gear = isObj(value.gear) ? value.gear : {}
  return { ...value, desks: Math.max(old, Math.ceil(people / 2)), gear: { founder: 0, d1: 0, d2: 0, ...gear, d3: 0, d4: 0 } }
}

/** Portfolios from before the top floor: Goksel Bey is absent and the gear table grows two more desks. */
export function lacksGokselField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'desks') && !Object.prototype.hasOwnProperty.call(value, 'goksel')
}

export function upgradeGokselField(value: Record<string, unknown>): Record<string, unknown> {
  const gear = isObj(value.gear) ? value.gear : {}
  return { ...value, goksel: false, gear: { ...gear, d5: 0, d6: 0 } }
}

/** Portfolios from before levels and internships: everyone starts at their archetype's level, no intern. */
export function lacksLevelField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'goksel') && !Object.prototype.hasOwnProperty.call(value, 'intern')
}

export function upgradeLevelField(value: Record<string, unknown>): Record<string, unknown> {
  const employees = Array.isArray(value.employees)
    ? (value.employees as Record<string, unknown>[]).map((e) => ({ ...e, level: START_LEVEL[String(e.archetype)] ?? 1 }))
    : value.employees
  return { ...value, employees, intern: 0 }
}

/** Portfolios from before the software office: it starts empty. */
export function lacksDevField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'intern') && Object.prototype.hasOwnProperty.call(value, 'tea') && !Object.prototype.hasOwnProperty.call(value, 'dev')
}

export function upgradeDevField(value: Record<string, unknown>): Record<string, unknown> {
  return { ...value, dev: NO_DEV }
}

/** Portfolios whose software office predates follow-up modules. */
export function lacksDevModules(value: unknown): boolean {
  return isObj(value) && isObj(value.dev) && !Object.prototype.hasOwnProperty.call(value.dev, 'modules')
}

export function upgradeDevModules(value: Record<string, unknown>): Record<string, unknown> {
  return { ...value, dev: { ...(value.dev as Record<string, unknown>), modules: [], module: null } }
}

/** Portfolios from before late-game spending. */
export function lacksLateField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'dev') && !Object.prototype.hasOwnProperty.call(value, 'late')
}

export function upgradeLateField(value: Record<string, unknown>): Record<string, unknown> {
  return { ...value, late: NO_LATE }
}

/** Portfolios from before monthly overtime. */
export function lacksOvertimeField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'branch') && !Object.prototype.hasOwnProperty.call(value, 'overtime')
}

export function upgradeOvertimeField(value: Record<string, unknown>): Record<string, unknown> {
  return { ...value, overtime: 0 }
}

/** Portfolios from before the branch office. */
export function lacksBranchField(value: unknown): boolean {
  return isObj(value) && Object.prototype.hasOwnProperty.call(value, 'late') && !Object.prototype.hasOwnProperty.call(value, 'branch')
}

export function upgradeBranchField(value: Record<string, unknown>): Record<string, unknown> {
  return { ...value, branch: null }
}

// ---------------------------------------------------------------- bankruptcy
export const BANKRUPTCY_MONTHS = 3 // month ends in a row with a negative balance
export const BANKRUPTCY_FROM_MONTH = 7 // the first months are a learning phase

/** How many of the latest month ends in a row closed with a negative balance. */
export function debtMonths(history: readonly Pick<PortfolioReport, 'month' | 'endingCash'>[]): number {
  let n = 0
  for (let i = history.length - 1; i >= 0 && history[i].endingCash < 0 && history[i].month >= BANKRUPTCY_FROM_MONTH; i -= 1) n += 1
  return n
}

export function isBankrupt(portfolio: Pick<Portfolio, 'history'>): boolean {
  return debtMonths(portfolio.history) >= BANKRUPTCY_MONTHS
}
