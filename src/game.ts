/**
 * Payroll Tycoon - pure domain rules for the first payroll month.
 *
 * All money values are integer "smallest units" (100 units = 1 displayed unit).
 * Every exported operation is pure and returns JSON-safe data.
 */

import { resolveEvent, rollEvent } from './eventRules'
import { ACHIEVEMENT_REPUTATION, newlyEarned } from './achievements'
import { calendarNote, monthName } from './calendar'
import { BRANCH_COST, BRANCH_MIN_REPUTATION, CITIES, CITY_IDS, PROBLEMS, managerCandidatesFor, managerSalary, managerTitle, newBranch, type CityId } from './branch'
import { applyToTeam, inSeason, lateItem, monthsUntil } from './lateGame'
import { DEV_MAX, MODULES, MODULE_IDS, PROGRAM_COST, programDone, type ModuleId, devCandidatesFor, devSalary, devTitle } from './dev'
import { isLookIndex, lookOf } from './look'
import { START_LEVEL, MAX_OVERTIME, MAX_TEA, MORALE_START, MORALE_TRAINING_GAIN, TEA_PLANS, OVERTIME_PLANS, clampMorale, moraleShift } from './crew'
import {
  DECOR,
  DECOR_REPUTATION_GAIN,
  clampReputation,
  type DecorId,
  type DeskId,
  type GearItem,
  DESK_LABEL,
  GEAR_COST,
  GEAR_ITEMS,
  GEAR_LABEL,
  GEAR_LEVEL,
  desksOf,
  deskCost,
  PEOPLE_PER_DESK,
  FOUNDER_COURSE_WEEK_LOSS,
  HAPPY_HOUR_COST,
  HAPPY_HOUR_POINTS,
  MAX_TRAININGS,
  PERKS,
  TRAINING_CAPACITY,
  founderCourseCost,
  trainingCost,
  type PerkId,
} from './shop'
import {
  MAX_CLIENTS,
  SEATS,
  TEKIN_COST,
  MAX_RAISE,
  RAISE_ASKS,
  raiseAccepted,
  OFFICE_NAMES,
  MAX_HISTORY,
  WEEKS_PER_MONTH,
  applyWeek,
  catalogEntry,
  closeMonth,
  createPortfolio,
  hasStaffFlag,
  isLegacyPortfolio,
  lacksEventFields,
  lacksShopFields,
  lacksCalendarFields,
  lacksLoyaltyFields,
  lacksGearField,
  lacksLevelField,
  lacksDevField,
  lacksDevModules,
  lacksBranchField,
  lacksOvertimeField,
  upgradeOvertimeField,
  isBankrupt,
  upgradeBranchField,
  lacksLateField,
  upgradeLateField,
  upgradeDevModules,
  upgradeDevField,
  upgradeLevelField,
  lacksGokselField,
  upgradeGokselField,
  lacksDesksField,
  upgradeDesksField,
  lacksMoraleFields,
  upgradeMoraleFields,
  upgradeGearField,
  upgradeLoyaltyFields,
  upgradeCalendarFields,
  upgradeShopFields,
  employeeCapacity,
  upgradeEventFields,
  newClient,
  seedFromText,
  startMonth,
  upgradeLegacyPortfolio,
  upgradeStaffFlag,
  upgradeStatus,
  validatePortfolio,
  type Portfolio,
} from './portfolio'

/** Guided first month. Later months run in the portfolio loop (see PORTFOLIO_PHASES). */
export const PHASES = [
  'offer',
  'documents',
  'calculation',
  'approval',
  'collection',
  'report',
] as const

export const PORTFOLIO_PHASES = ['week', 'monthReport'] as const

type TutorialPhase = (typeof PHASES)[number]
export type Phase = TutorialPhase | (typeof PORTFOLIO_PHASES)[number]

export const CURRENCY = {
  code: 'TRY',
  name: 'TL',
  minorUnitsPerMajor: 100,
} as const

export const CLIENT = {
  id: 'client-mavi-firin',
  name: 'Mavi Fırın',
} as const

export const INVOICE_AMOUNT = 150_000
export const MONTHLY_RENT = 35_000
export const FOUNDER_MONTHLY_EXPENSE = 45_000
export const MONTHLY_EXPENSES = MONTHLY_RENT + FOUNDER_MONTHLY_EXPENSE
export const STARTING_CASH = 500_000

export const PAYROLL_EMPLOYEE_NAME = 'Mavi Fırın Çalışanı'

/** Catalog clients the player may pick as the very first client. */
export const STARTER_IDS = ['mavi-firin', 'cicek-atolyesi', 'yildiz-kuafor', 'yesil-oto', 'ege-kirtasiye'] as const
export const starterClient = (catalogId: string) => ({ id: `client-${catalogId}`, name: catalogEntry(catalogId)?.name ?? CLIENT.name })
export const starterCatalogId = (clientId: string) => clientId.replace(/^client-/, '')

export const PAYROLL_WORKSHEET = {
  basePay: 300_000,
  bonus: 25_000,
  deductions: 40_000,
  net: 285_000,
} as const

export const DOCUMENT_ISSUES = [
  {
    id: 'missing-signature',
    label: 'Eksik imza',
    detail: 'Teslim formundaki imza alanı boş.',
  },
  {
    id: 'old-address',
    label: 'Eski adres',
    detail: 'Adres bilgisi bu dönem için güncellenmiş görünüyor.',
  },
  {
    id: 'missing-stamp',
    label: 'Eksik kaşe',
    detail: 'Kaşe bu dosyada zorunlu değil.',
  },
] as const

export type DocumentIssueId = (typeof DOCUMENT_ISSUES)[number]['id']
export const CORRECT_DOCUMENT_ISSUE_ID: DocumentIssueId = 'missing-signature'

export const CALCULATION_OPTIONS = [275_000, 285_000, 315_000] as const
export const CORRECT_NET = PAYROLL_WORKSHEET.net

export type FeedbackKind = 'info' | 'success' | 'warning' | 'error'

export interface GameFeedback {
  kind: FeedbackKind
  code: string
  message: string
}

export interface ClientInfo {
  id: string
  name: string
}

export interface Invoice {
  id: string
  amount: number
  paid: boolean
}

export interface PayrollWorksheet {
  basePay: number
  bonus: number
  deductions: number
  net: number
}

export interface PayrollCase {
  id: string
  employeeName: string
  worksheet: PayrollWorksheet
  documentIssue: DocumentIssueId | null
  calculatedNet: number | null
  approved: boolean
}

export interface MonthReport {
  month: number
  invoiceId: string
  payrollId: string
  income: number
  rentExpense: number
  founderExpense: number
  expenses: number
  net: number
  startingCash: number
  endingCash: number
}

export const FOUNDER_STYLES = ['m', 'f'] as const
export type FounderStyle = (typeof FOUNDER_STYLES)[number]
export const FOUNDER_SKINS = [1, 2, 3, 4] as const
export type FounderSkin = (typeof FOUNDER_SKINS)[number]
export const COMPANY_NAME_MAX = 24
export const FOUNDER_NAME_MAX = 18
export const DEFAULT_COMPANY_NAME = 'Bordro Ofisi'
export const DEFAULT_FOUNDER_NAME = 'Kurucu'

/** Player-chosen identity. Cosmetic only: it never affects money or phase rules. */
export interface Profile {
  companyName: string
  founderName: string
  style: FounderStyle
  skin: FounderSkin
  // Added with the character creator; older saves lack them (see lookOf).
  hair?: number
  outfit?: number
  glasses?: boolean
}

export interface GameState {
  profile?: Profile
  portfolio?: Portfolio
  month: number
  phase: Phase
  cash: number
  monthStartingCash: number
  client: ClientInfo
  invoice: Invoice
  payroll: PayrollCase
  reports: MonthReport[]
  feedback: GameFeedback | null
}

export type GameAction =
  | {
      type: 'SET_PROFILE'
      companyName: string
      founderName: string
      style: FounderStyle
      skin: FounderSkin
      hair?: number
      outfit?: number
      glasses?: boolean
    }
  | { type: 'ACCEPT_OFFER'; offerId: string }
  | { type: 'DROP_CLIENT'; clientId: string }
  | { type: 'SET_PRIORITY'; clientId: string | null }
  | { type: 'HIRE_EMPLOYEE'; candidateId: string }
  | { type: 'FIRE_EMPLOYEE'; employeeId: string }
  | { type: 'UPGRADE_OFFICE' }
  | { type: 'BUY_PERK'; perkId: PerkId }
  | { type: 'BUY_GEAR'; desk: DeskId; item: GearItem }
  | { type: 'BUY_DESK' }
  | { type: 'TRAIN'; target: string } // 'founder' or an employee id
  | { type: 'HAPPY_HOUR' }
  | { type: 'BUY_DECOR'; decorId: DecorId }
  | { type: 'WORK_WEEK' }
  | { type: 'RESOLVE_EVENT'; choice: 'a' | 'b' }
  | { type: 'ACCEPT_CLIENT' }
  | { type: 'SET_STARTER'; catalogId: string }
  | { type: 'HIRE_TEKIN' }
  | { type: 'HIRE_DEV'; candidateId: string }
  | { type: 'FIRE_DEV'; devId: string }
  | { type: 'START_PROGRAM' }
  | { type: 'START_MODULE'; moduleId: ModuleId }
  | { type: 'BUY_LATE'; itemId: string }
  | { type: 'OPEN_BRANCH'; cityId: string; candidateId: string }
  | { type: 'SET_MANAGER'; candidateId: string }
  | { type: 'FIX_BRANCH' }
  | { type: 'SET_TEA'; level: number }
  | { type: 'SET_OVERTIME'; level: number }
  | { type: 'NEGOTIATE'; clientId: string; ask: number }
  | { type: 'NEXT_MONTH' }

export type GameStateValidation =
  | { ok: true; state: GameState }
  | { ok: false; reason: string }

const GAME_STATE_KEYS = [
  'month',
  'phase',
  'cash',
  'monthStartingCash',
  'client',
  'invoice',
  'payroll',
  'reports',
  'feedback',
] as const

const PROFILE_KEYS = ['companyName', 'founderName', 'style', 'skin'] as const
const PROFILE_LOOK_KEYS = ['hair', 'outfit', 'glasses'] as const

/** The four identity keys, plus either none or all of the creator's keys. */
function hasProfileKeys(profile: Record<string, unknown>): boolean {
  const keys = Object.keys(profile)
  if (!PROFILE_KEYS.every((key) => keys.includes(key))) return false
  const extra = keys.filter((key) => !(PROFILE_KEYS as readonly string[]).includes(key))
  return extra.length === 0 || (extra.length === PROFILE_LOOK_KEYS.length && PROFILE_LOOK_KEYS.every((key) => extra.includes(key)))
}
const CLIENT_KEYS = ['id', 'name'] as const
const INVOICE_KEYS = ['id', 'amount', 'paid'] as const
const PAYROLL_KEYS = [
  'id',
  'employeeName',
  'worksheet',
  'documentIssue',
  'calculatedNet',
  'approved',
] as const
const WORKSHEET_KEYS = ['basePay', 'bonus', 'deductions', 'net'] as const
const REPORT_KEYS = [
  'month',
  'invoiceId',
  'payrollId',
  'income',
  'rentExpense',
  'founderExpense',
  'expenses',
  'net',
  'startingCash',
  'endingCash',
] as const
const FEEDBACK_KEYS = ['kind', 'code', 'message'] as const
const FEEDBACK_KINDS: readonly FeedbackKind[] = [
  'info',
  'success',
  'warning',
  'error',
]

function invoiceIdForMonth(month: number): string {
  return `invoice-m${month}`
}

function payrollIdForMonth(month: number): string {
  return `payroll-m${month}`
}

function isSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

function safeAdd(left: number, right: number): number | null {
  const result = left + right
  return Number.isSafeInteger(result) ? result : null
}

function safeSubtract(left: number, right: number): number | null {
  const result = left - right
  return Number.isSafeInteger(result) ? result : null
}

function makeFeedback(
  kind: FeedbackKind,
  code: string,
  message: string,
): GameFeedback {
  return { kind, code, message }
}

function withFeedback(
  state: GameState,
  kind: FeedbackKind,
  code: string,
  message: string,
): GameState {
  return { ...state, feedback: makeFeedback(kind, code, message) }
}

function rejected(
  state: GameState,
  code: string,
  message: string,
  kind: FeedbackKind = 'warning',
): GameState {
  return withFeedback(state, kind, code, message)
}


/** Trim, collapse whitespace, drop control characters and cap the length. */
export function sanitizeName(value: unknown, max: number, fallback: string): string {
  if (typeof value !== 'string') return fallback
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  const cut = Array.from(cleaned).slice(0, max).join('').trim()
  return cut.length > 0 ? cut : fallback
}

export function createInitialState(): GameState {
  return {
    month: 1,
    phase: 'offer',
    cash: STARTING_CASH,
    monthStartingCash: STARTING_CASH,
    client: { ...CLIENT },
    invoice: {
      id: invoiceIdForMonth(1),
      amount: INVOICE_AMOUNT,
      paid: false,
    },
    payroll: {
      id: payrollIdForMonth(1),
      employeeName: PAYROLL_EMPLOYEE_NAME,
      worksheet: { ...PAYROLL_WORKSHEET },
      documentIssue: null,
      calculatedNet: null,
      approved: false,
    },
    reports: [],
    feedback: makeFeedback(
      'info',
      'OFFER_READY',
      'Mavi Fırın teklifini incele ve sözleşmeyi kabul et.',
    ),
  }
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  // Three month ends in a row in the red: the company is bankrupt and nothing more can be done but start again.
  if (state.portfolio && isBankrupt(state.portfolio)) return rejected(state, 'BANKRUPT', 'Şirket iflas etti. Yeni bir oyun başlatabilirsin.')
  switch (action.type) {
    case 'SET_PROFILE': {
      const companyName = sanitizeName(action.companyName, COMPANY_NAME_MAX, DEFAULT_COMPANY_NAME)
      const founderName = sanitizeName(action.founderName, FOUNDER_NAME_MAX, DEFAULT_FOUNDER_NAME)
      const style: FounderStyle = FOUNDER_STYLES.includes(action.style) ? action.style : 'm'
      const skin: FounderSkin = FOUNDER_SKINS.includes(action.skin) ? action.skin : 1
      const look = lookOf({ style, skin, hair: action.hair, outfit: action.outfit, glasses: action.glasses })
      const next: GameState = { ...state, profile: { companyName, founderName, style, skin, hair: look.hair, outfit: look.outfit, glasses: look.glasses } }
      return state.phase === 'offer' && state.month === 1
        ? withFeedback(next, 'success', 'PROFILE_SET', `${companyName} kuruldu. ${CLIENT.name} teklifini incele ve sözleşmeyi kabul et.`)
        : next
    }

    case 'ACCEPT_OFFER':
    case 'DROP_CLIENT':
    case 'SET_PRIORITY':
    case 'HIRE_EMPLOYEE':
    case 'FIRE_EMPLOYEE':
    case 'UPGRADE_OFFICE':
    case 'BUY_PERK':
    case 'BUY_GEAR':
    case 'BUY_DESK':
    case 'TRAIN':
    case 'HAPPY_HOUR':
    case 'BUY_DECOR':
    case 'HIRE_TEKIN':
    case 'HIRE_DEV':
    case 'FIRE_DEV':
    case 'START_PROGRAM':
    case 'START_MODULE':
    case 'BUY_LATE':
    case 'OPEN_BRANCH':
    case 'SET_MANAGER':
    case 'FIX_BRANCH':
    case 'SET_TEA':
    case 'SET_OVERTIME':
    case 'NEGOTIATE':
    case 'WORK_WEEK':
    case 'RESOLVE_EVENT':
      return portfolioReducer(state, action)

    case 'SET_STARTER': {
      if (state.phase !== 'offer' || state.portfolio || state.month !== 1) return rejected(state, 'INVALID_PHASE', 'İlk müşteri yalnızca sözleşme kabul edilmeden önce seçilir.')
      if (!(STARTER_IDS as readonly string[]).includes(action.catalogId)) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri başlangıç listesinde yok.')
      const picked = starterClient(action.catalogId)
      return {
        ...state,
        client: picked,
        payroll: { ...state.payroll, employeeName: `${picked.name} Çalışanı` },
        feedback: makeFeedback('info', 'STARTER_PICKED', `${picked.name} ilk müşterin olarak seçildi.`),
      }
    }

    case 'ACCEPT_CLIENT': {
      if (state.phase !== 'offer' || state.portfolio) {
        return rejected(state, 'INVALID_PHASE', 'Sözleşme şu anda kabul edilemez.')
      }
      // The guided payroll month is gone: the contract starts the real portfolio loop in February.
      const month = 2
      return withFeedback(
        {
          ...state,
          month,
          phase: 'week',
          monthStartingCash: state.cash,
          portfolio: createPortfolio(seedFromText(state.profile?.companyName ?? ''), month, state.cash, starterCatalogId(state.client.id)),
        },
        'success',
        'CONTRACT_ACCEPTED',
        `${state.client.name} ile çalışmaya başladın. Önce müşteri kartına bak, sonra “Bordroları hesapla”ya bas.`,
      )
    }

    case 'NEXT_MONTH': {
      if (state.portfolio) {
        if (state.phase !== 'monthReport') {
          return rejected(state, 'INVALID_PHASE', 'Sonraki aya yalnızca ay raporundan geçilir.')
        }
        const upcoming = safeAdd(state.month, 1)
        if (upcoming === null) {
          return rejected(state, 'MONTH_OVERFLOW', 'Dönem sınırı aşıldı; sonraki ay başlatılamadı.')
        }
        const started = startMonth(state.portfolio, upcoming, state.cash)
        const monthPortfolio = upcoming === 4
          ? { ...started.portfolio, event: rollEvent(started.portfolio, upcoming, 1) }
          : started.portfolio
        const changeText = started.changes
          .map((change) => `${catalogEntry(change.id)?.name} ${change.from} → ${change.to}`)
          .join(', ')
        return withFeedback(
          {
            ...state,
            month: upcoming,
            phase: 'week',
            monthStartingCash: state.cash,
            portfolio: monthPortfolio,
          },
          'info',
          'NEXT_MONTH_STARTED',
          `${upcoming}. ay başladı (${monthName(upcoming)}).${calendarNote(upcoming) ? ` ${calendarNote(upcoming)!.title}: kapasite ${calendarNote(upcoming)!.capacity}.` : ''}${changeText ? ` Bordro sayısı değişti: ${changeText}.` : ''}${monthPortfolio.event ? ' Ay başında belge aktarım olay kartı var.' : ''} Teklifleri incele, sonra haftayı çalış.`,
        )
      }
      return rejected(state, 'INVALID_PHASE', 'Önce ilk müşteriyi seçip sözleşmeyi kabul et.')
    }

    default:
      return state
  }
}

type PortfolioAction = Extract<
  GameAction,
  { type: 'ACCEPT_OFFER' | 'DROP_CLIENT' | 'SET_PRIORITY' | 'HIRE_EMPLOYEE' | 'FIRE_EMPLOYEE' | 'UPGRADE_OFFICE' | 'BUY_PERK' | 'BUY_GEAR' | 'BUY_DESK' | 'TRAIN' | 'HAPPY_HOUR' | 'BUY_DECOR' | 'HIRE_TEKIN' | 'HIRE_DEV' | 'FIRE_DEV' | 'START_PROGRAM' | 'START_MODULE' | 'BUY_LATE' | 'OPEN_BRANCH' | 'SET_MANAGER' | 'FIX_BRANCH' | 'SET_TEA' | 'SET_OVERTIME' | 'NEGOTIATE' | 'WORK_WEEK' | 'RESOLVE_EVENT' }
>

const tl = (minor: number) => formatMoney(minor).replace(/,00 TL$/, ' TL')

/** Cash after paying `cost`, or the rejection code when the purchase cannot go through. */
function spend(state: GameState, cost: number): number | 'INSUFFICIENT_CASH' | 'AMOUNT_OVERFLOW' {
  if (state.cash < cost) return 'INSUFFICIENT_CASH'
  const cash = safeSubtract(state.cash, cost)
  return cash === null ? 'AMOUNT_OVERFLOW' : cash
}

function portfolioReducer(state: GameState, action: PortfolioAction): GameState {
  const pf = state.portfolio
  if (!pf || state.phase !== 'week') {
    return rejected(state, 'INVALID_PHASE', 'Bu işlem şu anda yapılamaz. Önce mevcut adımı tamamla.')
  }
  const update = (next: Portfolio, kind: FeedbackKind, code: string, message: string) =>
    withFeedback({ ...state, portfolio: next }, kind, code, message)
  const nameOf = (id: string) => catalogEntry(id)?.name ?? id

  switch (action.type) {
    case 'SET_PRIORITY': {
      if (action.clientId !== null && !pf.clients.some((client) => client.id === action.clientId)) {
        return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      }
      return update(
        { ...pf, priorityId: action.clientId },
        'info',
        'PRIORITY_SET',
        action.clientId ? `${nameOf(action.clientId)} bu hafta öncelikli.` : 'Öncelik kaldırıldı; iş ödeme gününe göre sıralanır.',
      )
    }

    case 'ACCEPT_OFFER': {
      if (pf.week !== 1) return rejected(state, 'OFFERS_CLOSED', 'Teklifler yalnızca ay başında kabul edilir.')
      const entry = pf.offerIds.includes(action.offerId) ? catalogEntry(action.offerId) : undefined
      if (!entry) return rejected(state, 'UNKNOWN_OFFER', 'Bu teklif artık geçerli değil.')
      if (pf.clients.length >= MAX_CLIENTS[pf.level]) {
        return rejected(state, 'CLIENT_LIMIT', `Bu ofiste aynı anda en fazla ${MAX_CLIENTS[pf.level]} müşteri yönetebilirsin.`)
      }
      return update(
        {
          ...pf,
          clients: [...pf.clients, newClient(entry)],
          offerIds: pf.offerIds.filter((id) => id !== entry.id),
        },
        'success',
        'OFFER_ACCEPTED',
        `${entry.name} portföye eklendi. Ödeme günü ${entry.deadline}. hafta.`,
      )
    }

    case 'DROP_CLIENT': {
      if (pf.week !== 1) return rejected(state, 'DROP_CLOSED', 'Sözleşme yalnızca ay başında sonlandırılır.')
      if (!pf.clients.some((client) => client.id === action.clientId)) {
        return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      }
      return update(
        {
          ...pf,
          clients: pf.clients.filter((client) => client.id !== action.clientId),
          priorityId: pf.priorityId === action.clientId ? null : pf.priorityId,
        },
        'warning',
        'CLIENT_DROPPED',
        `${nameOf(action.clientId)} ile sözleşme sonlandırıldı.`,
      )
    }

    case 'HIRE_EMPLOYEE': {
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Çalışan için önce 2. seviye ofise taşınmalısın.')
      if (pf.week !== 1) return rejected(state, 'HIRE_CLOSED', 'İşe alım yalnızca ay başında yapılır.')
      if (pf.employees.length >= SEATS[pf.level]) {
        return rejected(state, 'TEAM_FULL', `Bu ofiste en fazla ${SEATS[pf.level]} çalışan oturabilir.`)
      }
      if (pf.employees.length >= PEOPLE_PER_DESK * pf.desks) {
        return rejected(state, 'NO_DESK', pf.desks >= SEATS[pf.level] ? 'Tüm masalar dolu.' : 'Önce bir masa almalısın; bir masaya en fazla iki kişi oturur.')
      }
      const candidate = pf.candidates.find((item) => item.id === action.candidateId)
      if (!candidate) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu aday artık listede yok.')
      return update(
        {
          ...pf,
          employees: [...pf.employees, { ...candidate, tenure: 0, trainings: 0, morale: MORALE_START, level: START_LEVEL[candidate.archetype] ?? 1 }],
          candidates: pf.candidates.filter((item) => item.id !== candidate.id),
        },
        'success',
        'EMPLOYEE_HIRED',
        `${candidate.name} ekibe katıldı (${tl(candidate.salary)}/ay). ${pf.employees.length + 1 > pf.desks ? 'İki kişi bir masayı paylaşıyor: paylaşanların kapasitesi %5 azalır.' : 'Kapasite arttı.'}`,
      )
    }

    case 'FIRE_EMPLOYEE': {
      if (pf.week !== 1) return rejected(state, 'FIRE_CLOSED', 'İşten çıkarma yalnızca ay başında yapılır.')
      const person = pf.employees.find((item) => item.id === action.employeeId)
      if (!person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      const cash = safeSubtract(state.cash, person.salary)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        {
          ...state,
          cash,
          portfolio: { ...pf, employees: pf.employees.filter((item) => item.id !== person.id), oneOff: pf.oneOff + person.salary },
        },
        'warning',
        'EMPLOYEE_LEFT',
        `${person.name} ile yollar ayrıldı. Bir aylık maaş (${tl(person.salary)}) kıdem tazminatı olarak ödendi.`,
      )
    }

    case 'UPGRADE_OFFICE': {
      if (pf.week !== 1) return rejected(state, 'MOVE_CLOSED', 'Taşınma yalnızca ay başında yapılır.')
      if (pf.level >= 5) return rejected(state, 'ALREADY_UPGRADED', 'Zaten en büyük ofistesin.')
      const status = upgradeStatus(pf, state.cash)
      const spec = status.spec!
      if (!status.ready) {
        return rejected(state, 'UPGRADE_NOT_READY', `Taşınma şartları henüz tamamlanmadı: ${spec.clients} müşteri, ${tl(spec.cash)} kasa${spec.reputation > 0 ? `, ${spec.reputation} itibar` : ''} ve gecikmesiz bir ay gerekir.`)
      }
      const cash = safeSubtract(state.cash, spec.cost)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      const level = status.target!
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, level, goksel: level >= 4 ? true : pf.goksel, oneOff: pf.oneOff + spec.cost } },
        'success',
        'OFFICE_UPGRADED',
        `${OFFICE_NAMES[level]}'e taşındınız! Taşınma bedeli ${tl(spec.cost)}.${level === 2 ? ' Tekin Abi ilk çayı getirdi.' : level === 3 ? ' Cam duvarlı yeni ofiste 4 çalışan koltuğu var.' : level === 4 ? ' Göksel Bey ayrı masasında işe başladı.' : ' Üst katta yazılım ofisi açıldı: ekranın yanındaki oklarla geçiş yapabilirsin.'}`,
      )
    }

    case 'HIRE_DEV': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Yazılımcı için 5. seviye ofis gerekir.')
      if (pf.week !== 1) return rejected(state, 'HIRE_CLOSED', 'İşe alım yalnızca ay başında yapılır.')
      if (pf.dev.team.length >= DEV_MAX) return rejected(state, 'TEAM_FULL', `Yazılım ofisinde en fazla ${DEV_MAX} kişi oturur.`)
      const candidate = devCandidatesFor(pf.seed, state.month, pf.dev.team.map((d) => d.id)).find((c) => c.id === action.candidateId)
      if (!candidate) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu aday artık listede yok.')
      return update(
        { ...pf, dev: { ...pf.dev, team: [...pf.dev.team, { id: candidate.id, name: candidate.name, level: candidate.level, tenure: 0 }] } },
        'success',
        'DEV_HIRED',
        `${candidate.name} (${devTitle(candidate.level)}) yazılım ofisine katıldı: ${tl(devSalary(candidate))}/ay.`,
      )
    }

    case 'FIRE_DEV': {
      if (pf.week !== 1) return rejected(state, 'FIRE_CLOSED', 'İşten çıkarma yalnızca ay başında yapılır.')
      const dev = pf.dev.team.find((d) => d.id === action.devId)
      if (!dev) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu kişi yazılım ofisinde değil.')
      const cash = safeSubtract(state.cash, devSalary(dev))
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, dev: { ...pf.dev, team: pf.dev.team.filter((d) => d.id !== dev.id) }, oneOff: pf.oneOff + devSalary(dev) } },
        'warning',
        'DEV_LEFT',
        `${dev.name} ile yollar ayrıldı. Bir aylık maaş (${tl(devSalary(dev))}) kıdem tazminatı olarak ödendi.`,
      )
    }

    case 'START_PROGRAM': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Kendi programımız için 5. seviye ofis gerekir.')
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Proje yalnızca ay başında başlatılır.')
      if (pf.dev.started) return rejected(state, 'PROGRAM_STARTED', 'Program projesi zaten başladı.')
      if (pf.dev.team.length === 0) return rejected(state, 'NO_DEVS', 'Projeyi yürütecek en az bir yazılımcı gerekir.')
      const spent = spend(state, PROGRAM_COST)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(PROGRAM_COST)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, dev: { ...pf.dev, started: true }, oneOff: pf.oneOff + PROGRAM_COST } },
        'success',
        'PROGRAM_STARTED',
        `Kendi bordro programımızın geliştirmesi başladı (${tl(PROGRAM_COST)}).`,
      )
    }

    case 'START_MODULE': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Modül geliştirmek için 5. seviye ofis gerekir.')
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Proje yalnızca ay başında başlatılır.')
      if (!(MODULE_IDS as readonly string[]).includes(action.moduleId)) return rejected(state, 'UNKNOWN_MODULE', 'Böyle bir modül yok.')
      const spec = MODULES[action.moduleId]
      if (!programDone(pf.dev)) return rejected(state, 'PROGRAM_FIRST', 'Önce kendi bordro programımız bitmeli.')
      if (pf.dev.modules.includes(action.moduleId)) return rejected(state, 'MODULE_DONE', `${spec.label} zaten hazır.`)
      if (pf.dev.module) return rejected(state, 'MODULE_BUSY', 'Ekip şu anda başka bir modül üzerinde çalışıyor.')
      if (pf.dev.team.length === 0) return rejected(state, 'NO_DEVS', 'Projeyi yürütecek en az bir yazılımcı gerekir.')
      const spent = spend(state, spec.cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(spec.cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, dev: { ...pf.dev, module: { id: action.moduleId, points: 0 } }, oneOff: pf.oneOff + spec.cost } },
        'success',
        'MODULE_STARTED',
        `${spec.label} geliştirmesi başladı (${tl(spec.cost)}).`,
      )
    }

    case 'OPEN_BRANCH': {
      if (pf.level < 5) return rejected(state, 'LEVEL_REQUIRED', 'Şube ofisi için 5. seviye ofis gerekir.')
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Şube yalnızca ay başında açılır.')
      if (pf.branch) return rejected(state, 'BRANCH_OPEN', 'Şube ofisi zaten açık.')
      if (!(CITY_IDS as readonly string[]).includes(action.cityId)) return rejected(state, 'UNKNOWN_CITY', 'Böyle bir şehir yok.')
      if (pf.reputation < BRANCH_MIN_REPUTATION) return rejected(state, 'REPUTATION_LOW', `Şube için ${BRANCH_MIN_REPUTATION} itibar gerekir.`)
      const manager = managerCandidatesFor(pf.seed, state.month).find((c) => c.id === action.candidateId)
      if (!manager) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu müdür adayı artık listede yok.')
      const spent = spend(state, BRANCH_COST)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(BRANCH_COST)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      const city = CITIES[action.cityId as CityId]
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, branch: newBranch(action.cityId as CityId, manager, state.month), oneOff: pf.oneOff + BRANCH_COST } },
        'success',
        'BRANCH_OPENED',
        `${city.label} şubesi açıldı (${tl(BRANCH_COST)}). Müdür: ${manager.name}. Şubenin sonucu her ay raporuna yazılır.`,
      )
    }

    case 'SET_MANAGER': {
      if (!pf.branch) return rejected(state, 'NO_BRANCH', 'Önce şubeyi aç.')
      if (pf.week !== 1) return rejected(state, 'HIRE_CLOSED', 'Müdür değişikliği yalnızca ay başında yapılır.')
      const manager = managerCandidatesFor(pf.seed, state.month).find((c) => c.id === action.candidateId)
      if (!manager) return rejected(state, 'UNKNOWN_CANDIDATE', 'Bu müdür adayı artık listede yok.')
      if (manager.id === pf.branch.manager.id) return rejected(state, 'SAME_MANAGER', 'Bu kişi zaten şube müdürü.')
      const severance = managerSalary(pf.branch.manager)
      const cash = safeSubtract(state.cash, severance)
      if (cash === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash, portfolio: { ...pf, branch: { ...pf.branch, manager: { id: manager.id, name: manager.name, level: manager.level, tenure: 0 } }, oneOff: pf.oneOff + severance } },
        'success',
        'MANAGER_CHANGED',
        `${manager.name} (${managerTitle(manager.level)}) şube müdürü oldu. Eski müdüre bir aylık maaş (${tl(severance)}) tazminat ödendi.`,
      )
    }

    case 'FIX_BRANCH': {
      if (!pf.branch || !pf.branch.problem) return rejected(state, 'NO_PROBLEM', 'Şubede çözülecek bir sorun yok.')
      const problem = PROBLEMS[pf.branch.problem]
      const spent = spend(state, problem.cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(problem.cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, branch: { ...pf.branch, problem: null, health: Math.min(100, pf.branch.health + 5) }, oneOff: pf.oneOff + problem.cost } },
        'success',
        'BRANCH_FIXED',
        `${problem.label} çözüldü (${tl(problem.cost)}).`,
      )
    }

    case 'BUY_LATE': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Bu harcamalar yalnızca ay başında yapılır.')
      const item = lateItem(action.itemId)
      if (!item) return rejected(state, 'UNKNOWN_ITEM', 'Böyle bir harcama yok.')
      if (pf.level < item.level) return rejected(state, 'LEVEL_REQUIRED', `${item.label} için ${item.level}. seviye ofis gerekir.`)
      if (!inSeason(item, state.month)) return rejected(state, 'NOT_SEASON', `${item.label} her yıl ${monthName(item.month!)} ayında yapılır.`)
      const wait = monthsUntil(pf.late, item, state.month)
      if (wait > 0) return rejected(state, 'COOLDOWN', `${item.label} için ${wait} ay beklemelisin.`)
      if (item.kind === 'party' && pf.employees.length === 0) return rejected(state, 'NO_TEAM', 'Önce ekibini kur.')
      const spent = spend(state, item.cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(item.cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      const next: Portfolio = {
        ...pf,
        oneOff: pf.oneOff + item.cost,
        employees: applyToTeam(pf.employees, item),
        reputation: item.reputation ? clampReputation(pf.reputation + item.reputation) : pf.reputation,
        clients: item.loyalty ? pf.clients.map((c) => ({ ...c, loyalty: Math.min(100, c.loyalty + item.loyalty!) })) : pf.clients,
        late: { last: { ...pf.late.last, [item.id]: state.month }, rival: Math.max(0, pf.late.rival - (item.rival ?? 0)) },
      }
      return withFeedback(
        { ...state, cash: spent, portfolio: next },
        'success',
        'LATE_BOUGHT',
        `${item.label} tamam (${tl(item.cost)}).${item.kind === 'fair' ? ' Standda ilgi büyüktü: itibar ve müşteri memnuniyeti arttı, gelecek ay bir teklif daha gelebilir.' : item.kind === 'rival' ? ' Rakibin baskısı hafifledi.' : ' Ekip memnun.'}`,
      )
    }

    case 'BUY_PERK': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Yatırımlar yalnızca ay başında yapılır.')
      const perk = PERKS[action.perkId]
      if (!perk) return rejected(state, 'UNKNOWN_PERK', 'Böyle bir yatırım yok.')
      if (pf.perks.includes(perk.id)) return rejected(state, 'PERK_OWNED', `${perk.label} zaten alındı.`)
      if (pf.level < perk.level) return rejected(state, 'LEVEL_REQUIRED', `${perk.label} için ${perk.level}. seviye ofis gerekir.`)
      if (perk.requires && !pf.perks.includes(perk.requires)) return rejected(state, 'PERK_ORDER', `Önce ${PERKS[perk.requires].label} almalısın.`)
      const spent = spend(state, perk.cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(perk.cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, perks: [...pf.perks, perk.id], oneOff: pf.oneOff + perk.cost } },
        'success',
        'PERK_BOUGHT',
        `${perk.label} alındı (${tl(perk.cost)}).`,
      )
    }

    case 'BUY_DESK': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Masa yalnızca ay başında alınır.')
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Çalışan masası için 2. seviye ofis gerekir.')
      if (pf.desks >= SEATS[pf.level]) return rejected(state, 'DESKS_FULL', `Bu ofiste en fazla ${SEATS[pf.level]} çalışan masası olur.`)
      const cost = deskCost(pf.desks)
      const spent = spend(state, cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, desks: pf.desks + 1, oneOff: pf.oneOff + cost } },
        'success',
        'DESK_BOUGHT',
        `Yeni masa alındı (${tl(cost)}). Bir masaya en fazla iki kişi oturur.`,
      )
    }

    case 'BUY_GEAR': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Ekipman yalnızca ay başında alınır.')
      if (!(GEAR_ITEMS as readonly string[]).includes(action.item)) return rejected(state, 'UNKNOWN_GEAR', 'Böyle bir ekipman yok.')
      if (pf.level < GEAR_LEVEL) return rejected(state, 'LEVEL_REQUIRED', `Ekipman için ${GEAR_LEVEL}. seviye ofis gerekir.`)
      if (!desksOf(pf.desks).includes(action.desk)) return rejected(state, 'NO_SUCH_DESK', 'Bu ofiste böyle bir masa yok.')
      const have = pf.gear[action.desk]
      const want = action.item === 'ergo' ? 1 : 2
      if (have >= want) return rejected(state, 'GEAR_OWNED', `${DESK_LABEL[action.desk]} için ${GEAR_LABEL[action.item]} zaten alındı.`)
      if (have < want - 1) return rejected(state, 'GEAR_ORDER', `Önce ${GEAR_LABEL.ergo} almalısın.`)
      const cost = GEAR_COST[action.item]
      const spent = spend(state, cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, gear: { ...pf.gear, [action.desk]: want }, oneOff: pf.oneOff + cost } },
        'success',
        'GEAR_BOUGHT',
        `${DESK_LABEL[action.desk]}: ${GEAR_LABEL[action.item]} alındı (${tl(cost)}).`,
      )
    }

    case 'TRAIN': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Eğitim yalnızca ay başında planlanır.')
      const founder = action.target === 'founder'
      const person = founder ? null : pf.employees.find((item) => item.id === action.target)
      if (!founder && !person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte değil.')
      const taken = founder ? pf.founderTrainings : person!.trainings
      if (taken >= MAX_TRAININGS) return rejected(state, 'TRAINING_MAX', 'Bu kişi alabileceği tüm eğitimleri aldı.')
      const cost = founder ? founderCourseCost(taken) : trainingCost(person!.salary, taken)
      const loss = founder ? FOUNDER_COURSE_WEEK_LOSS : Math.floor(employeeCapacity(pf, person!) / WEEKS_PER_MONTH)
      const spent = spend(state, cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      const next: Portfolio = {
        ...pf,
        oneOff: pf.oneOff + cost,
        weekMod: pf.weekMod - loss,
        founderTrainings: founder ? taken + 1 : pf.founderTrainings,
        employees: founder ? pf.employees : pf.employees.map((item) => (item.id === person!.id ? { ...item, trainings: item.trainings + 1, capacity: item.capacity + TRAINING_CAPACITY, morale: clampMorale(item.morale + moraleShift(item.trait, MORALE_TRAINING_GAIN) + (item.trait === 'ambitious' ? MORALE_TRAINING_GAIN : 0)) } : item)),
      }
      return withFeedback(
        { ...state, cash: spent, portfolio: next },
        'success',
        'TRAINING_DONE',
        `${founder ? 'Kurucu' : person!.name} eğitime katıldı (${tl(cost)}). Bu hafta ${loss} puan iş çıkmaz; kapasite +${TRAINING_CAPACITY}, hata payı düşer.`,
      )
    }

    case 'BUY_DECOR': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Dekor yalnızca ay başında alınır.')
      const item = DECOR[action.decorId]
      if (!item) return rejected(state, 'UNKNOWN_DECOR', 'Böyle bir dekor yok.')
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Dekor için 2. seviye ofis gerekir.')
      if (pf.decor.includes(item.id)) return rejected(state, 'DECOR_OWNED', `${item.label} zaten ofiste.`)
      if (pf.reputation < item.reputation) return rejected(state, 'REPUTATION_LOW', `${item.label} için ${item.reputation} itibar gerekir.`)
      const spent = spend(state, item.cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(item.cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, decor: [...pf.decor, item.id], oneOff: pf.oneOff + item.cost, reputation: clampReputation(pf.reputation + DECOR_REPUTATION_GAIN) } },
        'success',
        'DECOR_BOUGHT',
        `${item.label} ofise kondu (${tl(item.cost)}). İtibar +${DECOR_REPUTATION_GAIN}.`,
      )
    }

    case 'HIRE_TEKIN': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'İşe alım yalnızca ay başında yapılır.')
      if (pf.level < 2) return rejected(state, 'LEVEL_REQUIRED', 'Tekin Abi için 2. seviye ofis gerekir.')
      if (pf.tekin) return rejected(state, 'TEKIN_HIRED', 'Tekin Abi zaten ofiste.')
      const spent = spend(state, TEKIN_COST)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(TEKIN_COST)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, tekin: true, oneOff: pf.oneOff + TEKIN_COST } },
        'success',
        'TEKIN_HIRED',
        `Tekin Abi işe başladı (tek seferlik ${tl(TEKIN_COST)}). İlk çayı o getirdi.`,
      )
    }

    case 'SET_TEA': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Çay planı yalnızca ay başında yapılır.')
      if (!pf.tekin) return rejected(state, 'NO_TEKIN', 'Çay molası için önce Tekin Abi işe alınmalı.')
      if (!Number.isInteger(action.level) || action.level < 1 || action.level > MAX_TEA) return rejected(state, 'BAD_TEA', 'Geçersiz çay planı.')
      if (pf.tea > 0) return rejected(state, 'TEA_SET', 'Bu ay için çay planı zaten yapıldı.')
      const plan = TEA_PLANS[action.level]
      const spent = spend(state, plan.cost)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(plan.cost)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, tea: action.level, oneOff: pf.oneOff + plan.cost } },
        'success',
        'TEA_SET',
        `${plan.label}: Tekin Abi tepsiyi doldurdu (${tl(plan.cost)}). Bu ay kapasite −${plan.capacity}, ay sonunda herkese +${plan.morale} moral.`,
      )
    }

    case 'SET_OVERTIME': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Mesai planı ay başında yapılır.')
      if (!Number.isInteger(action.level) || action.level < 0 || action.level > MAX_OVERTIME) return rejected(state, 'BAD_OVERTIME', 'Geçersiz mesai planı.')
      return withFeedback({ ...state, portfolio: { ...pf, overtime: action.level } }, 'info', 'OVERTIME_SET', `${OVERTIME_PLANS[action.level].label} seçildi.`)
    }

    case 'NEGOTIATE': {
      if (pf.week !== 1 || state.month % 12 !== 1) return rejected(state, 'NEGOTIATION_CLOSED', 'Zam pazarlığı yalnızca Ocak ayı başında yapılır.')
      const client = pf.clients.find((item) => item.id === action.clientId)
      if (!client) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      if (!(RAISE_ASKS as readonly number[]).includes(action.ask)) return rejected(state, 'BAD_ASK', 'Geçersiz zam oranı.')
      if (client.asked) return rejected(state, 'ALREADY_ASKED', `${nameOf(client.id)} ile bu ay zaten pazarlık yapıldı.`)
      if (client.raise + action.ask > MAX_RAISE) return rejected(state, 'RAISE_CAP', `${nameOf(client.id)} için daha fazla zam istenemez.`)
      const ok = raiseAccepted(pf.seed, state.month, client.id, client.loyalty, action.ask)
      const next = pf.clients.map((item) =>
        item.id !== client.id ? item : ok
          ? { ...item, asked: true, raise: item.raise + action.ask, loyalty: Math.max(0, item.loyalty - 3) }
          : { ...item, asked: true, loyalty: Math.max(0, item.loyalty - 12) })
      return update(
        { ...pf, clients: next },
        ok ? 'success' : 'warning',
        ok ? 'RAISE_WON' : 'RAISE_REFUSED',
        ok ? `${nameOf(client.id)} %${action.ask} zammı kabul etti.` : `${nameOf(client.id)} zammı reddetti ve biraz küstü.`,
      )
    }

    case 'HAPPY_HOUR': {
      if (pf.week !== 1) return rejected(state, 'SHOP_CLOSED', 'Happy Hour yalnızca ay başında ayarlanır.')
      if (pf.level < 2 || pf.employees.length === 0) return rejected(state, 'HAPPY_LOCKED', 'Happy Hour için 2. seviye ofis ve en az bir çalışan gerekir.')
      if (pf.capBonus > 0) return rejected(state, 'HAPPY_ACTIVE', 'Bu ay için Happy Hour zaten yapıldı.')
      const spent = spend(state, HAPPY_HOUR_COST)
      if (typeof spent === 'string') return rejected(state, spent, spent === 'INSUFFICIENT_CASH' ? `Kasada ${tl(HAPPY_HOUR_COST)} yok.` : 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback(
        { ...state, cash: spent, portfolio: { ...pf, capBonus: HAPPY_HOUR_POINTS, oneOff: pf.oneOff + HAPPY_HOUR_COST } },
        'success',
        'HAPPY_HOUR',
        `Happy Hour: börek ve çay ısmarlandı (${tl(HAPPY_HOUR_COST)}). Bu ay +${HAPPY_HOUR_POINTS} kapasite.`,
      )
    }

    case 'RESOLVE_EVENT': {
      const outcome = resolveEvent(pf, action.choice, state.month)
      if (!outcome) return rejected(state, 'NO_EVENT', 'Yanıtlanacak bir olay kartı yok.')
      // Event money, like client payments, is booked at month end (it is tracked in portfolio.eventNet).
      if (!Number.isSafeInteger(outcome.portfolio.eventNet)) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor.')
      return withFeedback({ ...state, portfolio: outcome.portfolio }, outcome.kind, 'EVENT_RESOLVED', outcome.message)
    }

    case 'WORK_WEEK': {
      if (pf.event) return rejected(state, 'EVENT_PENDING', 'Önce olay kartını yanıtla.')
      const result = applyWeek(pf)
      const gained = result.portfolio.collected - pf.collected
      if (!Number.isSafeInteger(result.portfolio.collected)) return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor; hafta işlenemedi.')
      // Payments are booked at month end, so a week's toast stays short: what was delivered and what is still open.
      const delivered = result.collectedNow.length
      const late = result.newlyLate.length
      const summary = `${pf.week}. hafta bitti` + (delivered ? ` · ${delivered} teslim (${tl(gained)} ay sonunda)` : '') + (late ? ` · ${late} gecikti` : '')
      const kind: FeedbackKind = late > 0 ? 'warning' : gained > 0 ? 'success' : 'info'
      if (pf.week < WEEKS_PER_MONTH) {
        const nextWeek = pf.week + 1
        const advanced: Portfolio = { ...result.portfolio, week: nextWeek, weekMod: 0 }
        const event = rollEvent(advanced, state.month, nextWeek)
        return withFeedback(
          { ...state, portfolio: { ...advanced, event } },
          kind,
          'WEEK_DONE',
          event ? `${summary} · olay kartı var` : summary,
        )
      }
      const workedPortfolio: Portfolio = { ...result.portfolio, priorityId: null }
      const closed = closeMonth(workedPortfolio, state.month, state.monthStartingCash)
      if (!Number.isSafeInteger(closed.report.endingCash)) {
        return rejected(state, 'AMOUNT_OVERFLOW', 'Tutar güvenli sayı sınırını aşıyor; ay kapatılamadı.')
      }
      const departed = closed.report.departed
      const history = [...workedPortfolio.history, closed.report].slice(-MAX_HISTORY)
      const won = newlyEarned(pf.achievements, {
        portfolio: { ...workedPortfolio, clients: closed.survivors },
        report: closed.report,
        history,
        cash: closed.report.endingCash,
        reputation: closed.reputation,
      })
      const wonText = won.length > 0 ? ` Başarım: ${won.map((item) => item.title).join(', ')}.` : ''
      return withFeedback(
        {
          ...state,
          phase: 'monthReport',
          cash: closed.report.endingCash,
          portfolio: {
            ...result.portfolio,
            clients: closed.survivors,
            reputation: clampReputation(closed.reputation + ACHIEVEMENT_REPUTATION * won.length),
            employees: closed.employees,
            achievements: [...pf.achievements, ...won.map((item) => item.id)],
            priorityId: pf.priorityId !== null && departed.includes(pf.priorityId) ? null : pf.priorityId,
            collected: closed.report.income,
            history: [...pf.history, closed.report].slice(-MAX_HISTORY),
          },
        },
        departed.length > 0 || kind === 'warning' ? 'warning' : 'success',
        'MONTH_CLOSED',
        (departed.length > 0
          ? `Ay kapandı · ${departed.map(nameOf).join(', ')} ayrıldı`
          : `Ay kapandı · net ${closed.report.net < 0 ? '−' : '+'}${tl(Math.abs(closed.report.net))}`) + wonText,
      )
    }
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasExactKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  const actual = Object.keys(value)
  return (
    actual.length === keys.length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
  )
}

function isValidFeedback(feedback: unknown): boolean {
  return (
    isPlainObject(feedback) &&
    hasExactKeys(feedback, FEEDBACK_KEYS) &&
    typeof feedback.kind === 'string' &&
    FEEDBACK_KINDS.includes(feedback.kind as FeedbackKind) &&
    typeof feedback.code === 'string' &&
    feedback.code.length > 0 &&
    typeof feedback.message === 'string' &&
    feedback.message.length > 0
  )
}

function invalid(reason: string): GameStateValidation {
  return { ok: false, reason }
}

/**
 * Strict structural validation for a domain state. It intentionally allows
 * negative cash when the report arithmetic is coherent: a loss is a valid
 * game state, not a corrupt save.
 */
function migrateLegacy(value: Record<string, unknown>): Record<string, unknown> | null {
  if (isSafeInteger(value.month) && hasStaffFlag(value.portfolio)) {
    return { ...value, portfolio: upgradeStaffFlag(value.portfolio as Record<string, unknown>, value.month) }
  }
  if (isSafeInteger(value.month) && lacksEventFields(value.portfolio)) {
    const cash = isSafeInteger(value.monthStartingCash) ? value.monthStartingCash : 0
    return { ...value, portfolio: upgradeEventFields(value.portfolio as Record<string, unknown>, value.month, cash) }
  }
  if (lacksOvertimeField(value.portfolio)) {
    return { ...value, portfolio: upgradeOvertimeField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksBranchField(value.portfolio)) {
    return { ...value, portfolio: upgradeBranchField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksLateField(value.portfolio)) {
    return { ...value, portfolio: upgradeLateField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksDevModules(value.portfolio)) {
    return { ...value, portfolio: upgradeDevModules(value.portfolio as Record<string, unknown>) }
  }
  if (lacksDevField(value.portfolio)) {
    return { ...value, portfolio: upgradeDevField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksLevelField(value.portfolio)) {
    return { ...value, portfolio: upgradeLevelField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksGokselField(value.portfolio)) {
    return { ...value, portfolio: upgradeGokselField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksDesksField(value.portfolio)) {
    return { ...value, portfolio: upgradeDesksField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksMoraleFields(value.portfolio)) {
    return { ...value, portfolio: upgradeMoraleFields(value.portfolio as Record<string, unknown>) }
  }
  if (lacksGearField(value.portfolio)) {
    return { ...value, portfolio: upgradeGearField(value.portfolio as Record<string, unknown>) }
  }
  if (lacksLoyaltyFields(value.portfolio)) {
    return { ...value, portfolio: upgradeLoyaltyFields(value.portfolio as Record<string, unknown>) }
  }
  if (isSafeInteger(value.month) && lacksCalendarFields(value.portfolio)) {
    return { ...value, portfolio: upgradeCalendarFields(value.portfolio as Record<string, unknown>, value.month) }
  }
  if (lacksShopFields(value.portfolio)) {
    return { ...value, portfolio: upgradeShopFields(value.portfolio as Record<string, unknown>) }
  }
  if (!isLegacyPortfolio(value.portfolio) || !isSafeInteger(value.month)) return null
  const legacy = value.portfolio as Record<string, unknown>
  if (value.phase === 'monthReport') {
    const upcoming = value.month + 1
    return {
      ...value,
      month: upcoming,
      phase: 'week',
      monthStartingCash: value.cash,
      portfolio: upgradeLegacyPortfolio(legacy, upcoming, isSafeInteger(value.cash) ? value.cash : 0),
    }
  }
  return { ...value, portfolio: upgradeLegacyPortfolio(legacy, value.month, isSafeInteger(value.monthStartingCash) ? value.monthStartingCash : 0) }
}

/** Saves from the removed guided first month become a fresh portfolio in February with the same client and cash. */
function migrateGuidedMonth(value: Record<string, unknown>): Record<string, unknown> | null {
  const phases = ['documents', 'calculation', 'approval', 'collection', 'report']
  if (Object.prototype.hasOwnProperty.call(value, 'portfolio') || typeof value.phase !== 'string' || !phases.includes(value.phase)) return null
  if (!isSafeInteger(value.cash)) return null
  const client = isPlainObject(value.client) && typeof value.client.id === 'string' ? value.client : null
  const starter = client && (STARTER_IDS as readonly string[]).includes(starterCatalogId(client.id as string)) ? starterCatalogId(client.id as string) : 'mavi-firin'
  const company = isPlainObject(value.profile) && typeof value.profile.companyName === 'string' ? value.profile.companyName : ''
  const picked = starterClient(starter)
  return {
    ...value,
    month: 2,
    phase: 'week',
    monthStartingCash: value.cash,
    client: picked,
    reports: [],
    invoice: { id: invoiceIdForMonth(2), amount: INVOICE_AMOUNT, paid: false },
    payroll: { ...(isPlainObject(value.payroll) ? value.payroll : {}), id: payrollIdForMonth(2), employeeName: `${picked.name} Çalışanı`, documentIssue: null, calculatedNet: null, approved: false, worksheet: { ...PAYROLL_WORKSHEET } },
    portfolio: createPortfolio(seedFromText(company), 2, value.cash, starter),
  }
}

export function validateGameState(value: unknown): GameStateValidation {
  if (isPlainObject(value)) {
    const guided = migrateGuidedMonth(value)
    if (guided) return validateGameState(guided)
  }
  if (isPlainObject(value) && Object.prototype.hasOwnProperty.call(value, 'portfolio')) {
    const migrated = migrateLegacy(value)
    if (migrated) return validateGameState(migrated)
  }
  if (!isPlainObject(value)) {
    return invalid('Oyun durumu beklenen alanlara sahip değil.')
  }
  // `profile` is optional so saves from before the setup screen stay valid.
  const hasProfile = Object.prototype.hasOwnProperty.call(value, 'profile')
  const hasPortfolio = Object.prototype.hasOwnProperty.call(value, 'portfolio')
  const core = Object.fromEntries(
    Object.entries(value).filter(([key]) => key !== 'profile' && key !== 'portfolio'),
  )
  if (!hasExactKeys(core, GAME_STATE_KEYS)) {
    return invalid('Oyun durumu beklenen alanlara sahip değil.')
  }
  if (hasProfile) {
    const profile = value.profile
    if (
      !isPlainObject(profile) ||
      !hasProfileKeys(profile) ||
      typeof profile.companyName !== 'string' ||
      profile.companyName.length === 0 ||
      Array.from(profile.companyName).length > COMPANY_NAME_MAX ||
      typeof profile.founderName !== 'string' ||
      profile.founderName.length === 0 ||
      Array.from(profile.founderName).length > FOUNDER_NAME_MAX ||
      !FOUNDER_STYLES.includes(profile.style as FounderStyle) ||
      !FOUNDER_SKINS.includes(profile.skin as FounderSkin) ||
      (profile.hair !== undefined && !isLookIndex.hair(profile.hair)) ||
      (profile.outfit !== undefined && !isLookIndex.outfit(profile.outfit)) ||
      (profile.glasses !== undefined && typeof profile.glasses !== 'boolean')
    ) {
      return invalid('Şirket veya kurucu bilgisi geçersiz.')
    }
  }
  if (!isSafeInteger(value.month) || value.month < 1) {
    return invalid('Ay bilgisi geçerli bir pozitif tam sayı değil.')
  }
  if (
    typeof value.phase !== 'string' ||
    !(hasPortfolio ? PORTFOLIO_PHASES : PHASES).includes(value.phase as never)
  ) {
    return invalid('Oyun aşaması geçersiz.')
  }
  if (!isSafeInteger(value.cash)) {
    return invalid('Kasa tutarı güvenli bir tam sayı değil.')
  }
  if (!isSafeInteger(value.monthStartingCash)) {
    return invalid('Ay başı kasa tutarı güvenli bir tam sayı değil.')
  }

  if (hasPortfolio) {
    if (
      !isPlainObject(value.client) ||
      !isPlainObject(value.invoice) ||
      !isPlainObject(value.payroll) ||
      !Array.isArray(value.reports)
    ) {
      return invalid('Portföy dönemindeki eski alanlar geçersiz.')
    }
    if (value.feedback !== null && !isValidFeedback(value.feedback)) {
      return invalid('Oyun geri bildirimi geçersiz.')
    }
    const checked = validatePortfolio(value.portfolio)
    if (!checked.ok) return invalid(checked.reason)
    const pf = checked.portfolio
    if (value.phase === 'week') {
      const paidSum = pf.clients.reduce((sum, client) => sum + client.paid, 0)
      // Income and event money wait for month end; saves from before that already had them in cash, so both are accepted.
      const start = value.monthStartingCash as number
      if (
        paidSum !== pf.collected ||
        (value.cash !== start - pf.oneOff && value.cash !== start + pf.collected + pf.eventNet - pf.oneOff)
      ) {
        return invalid('Kasa tutarı ay başı kasası ve haftalık tahsilatla uyuşmuyor.')
      }
    } else {
      const last = pf.history[pf.history.length - 1]
      if (
        !last ||
        last.month !== value.month ||
        pf.week !== WEEKS_PER_MONTH ||
        pf.collected !== last.income ||
        pf.event !== null ||
        value.cash !== last.endingCash ||
        value.monthStartingCash !== last.startingCash
      ) {
        return invalid('Ay raporu kasa tutarlarıyla uyuşmuyor.')
      }
    }
    return { ok: true, state: value as unknown as GameState }
  }

  if (
    !isPlainObject(value.client) ||
    !hasExactKeys(value.client, CLIENT_KEYS) ||
    !(STARTER_IDS as readonly string[]).includes(starterCatalogId(String(value.client.id))) ||
    value.client.id !== starterClient(starterCatalogId(String(value.client.id))).id ||
    value.client.name !== starterClient(starterCatalogId(String(value.client.id))).name
  ) {
    return invalid('Müşteri bilgisi geçersiz.')
  }

  const month = value.month
  const phase = value.phase as Phase

  if (
    !isPlainObject(value.invoice) ||
    !hasExactKeys(value.invoice, INVOICE_KEYS)
  ) {
    return invalid('Fatura bilgisi geçersiz.')
  }
  const invoice = value.invoice
  if (
    invoice.id !== invoiceIdForMonth(month) ||
    invoice.amount !== INVOICE_AMOUNT ||
    typeof invoice.paid !== 'boolean'
  ) {
    return invalid('Fatura kimliği, tutarı veya ödeme durumu geçersiz.')
  }

  if (
    !isPlainObject(value.payroll) ||
    !hasExactKeys(value.payroll, PAYROLL_KEYS)
  ) {
    return invalid('Bordro bilgisi geçersiz.')
  }
  const payroll = value.payroll
  if (
    payroll.id !== payrollIdForMonth(month) ||
    payroll.employeeName !== `${(value.client as { name: string }).name} Çalışanı` ||
    typeof payroll.approved !== 'boolean'
  ) {
    return invalid('Bordro kimliği veya onay durumu geçersiz.')
  }
  if (
    !isPlainObject(payroll.worksheet) ||
    !hasExactKeys(payroll.worksheet, WORKSHEET_KEYS)
  ) {
    return invalid('Bordro hesap fişi geçersiz.')
  }
  const worksheet = payroll.worksheet
  if (
    worksheet.basePay !== PAYROLL_WORKSHEET.basePay ||
    worksheet.bonus !== PAYROLL_WORKSHEET.bonus ||
    worksheet.deductions !== PAYROLL_WORKSHEET.deductions ||
    worksheet.net !== PAYROLL_WORKSHEET.net
  ) {
    return invalid('Bordro hesap fişi tutarları geçersiz.')
  }
  if (
    payroll.documentIssue !== null &&
    payroll.documentIssue !== CORRECT_DOCUMENT_ISSUE_ID
  ) {
    return invalid('Evrak sorunu seçimi geçersiz.')
  }
  if (
    payroll.calculatedNet !== null &&
    payroll.calculatedNet !== CORRECT_NET
  ) {
    return invalid('Bordro net tutarı geçersiz.')
  }

  if (value.feedback !== null && !isValidFeedback(value.feedback)) {
    return invalid('Oyun geri bildirimi geçersiz.')
  }

  const documentDone =
    payroll.documentIssue === CORRECT_DOCUMENT_ISSUE_ID
  const calculationDone = payroll.calculatedNet === CORRECT_NET
  const approved = payroll.approved === true
  const paid = invoice.paid === true

  switch (phase) {
    case 'offer':
    case 'documents': {
      if (
        payroll.documentIssue !== null ||
        payroll.calculatedNet !== null ||
        approved ||
        paid
      ) {
        return invalid('Teklif veya evrak aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'calculation': {
      if (
        !documentDone ||
        payroll.calculatedNet !== null ||
        approved ||
        paid
      ) {
        return invalid('Hesaplama aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'approval': {
      if (!documentDone || !calculationDone || approved || paid) {
        return invalid('Onay aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'collection': {
      if (!documentDone || !calculationDone || !approved) {
        return invalid('Tahsilat aşamasındaki görev durumu tutarsız.')
      }
      break
    }
    case 'report': {
      if (!documentDone || !calculationDone || !approved || !paid) {
        return invalid('Rapor aşamasındaki görev durumu tutarsız.')
      }
      break
    }
  }

  if (!Array.isArray(value.reports)) {
    return invalid('Dönem raporları bir dizi değil.')
  }
  const expectedReportCount = phase === 'report' ? month : month - 1
  if (value.reports.length !== expectedReportCount) {
    return invalid('Dönem raporu sayısı aşama veya ay ile uyuşmuyor.')
  }

  let previousEndingCash: number | null = null
  for (let index = 0; index < value.reports.length; index += 1) {
    const rawReport: unknown = value.reports[index]
    if (
      !isPlainObject(rawReport) ||
      !hasExactKeys(rawReport, REPORT_KEYS)
    ) {
      return invalid('Dönem raporu alanları geçersiz.')
    }
    const reportMonth = index + 1
    if (
      rawReport.month !== reportMonth ||
      rawReport.invoiceId !== invoiceIdForMonth(reportMonth) ||
      rawReport.payrollId !== payrollIdForMonth(reportMonth)
    ) {
      return invalid('Dönem raporu kimlikleri geçersiz.')
    }
    if (
      rawReport.income !== INVOICE_AMOUNT ||
      rawReport.rentExpense !== MONTHLY_RENT ||
      rawReport.founderExpense !== FOUNDER_MONTHLY_EXPENSE ||
      rawReport.expenses !== MONTHLY_EXPENSES ||
      rawReport.net !== INVOICE_AMOUNT - MONTHLY_EXPENSES
    ) {
      return invalid('Dönem raporu gelir veya gider tutarları geçersiz.')
    }
    if (
      !isSafeInteger(rawReport.startingCash) ||
      !isSafeInteger(rawReport.endingCash)
    ) {
      return invalid('Dönem raporu kasa tutarları güvenli değil.')
    }
    if (
      previousEndingCash !== null &&
      rawReport.startingCash !== previousEndingCash
    ) {
      return invalid('Dönem raporu kasa zinciri kopuk.')
    }
    const expectedEnding = safeAdd(
      rawReport.startingCash,
      rawReport.net,
    )
    if (expectedEnding === null || rawReport.endingCash !== expectedEnding) {
      return invalid('Dönem raporu kasa aritmetiği tutarsız.')
    }
    previousEndingCash = rawReport.endingCash
  }

  if (phase === 'report') {
    // The current month's report is already in the list. It carries the
    // current month's starting cash, while previousEndingCash is its ending
    // cash. Do not compare those two different amounts.
    const currentReport = value.reports[value.reports.length - 1]
    if (value.monthStartingCash !== currentReport.startingCash) {
      return invalid('Ay başı kasa tutarı kapanış raporuyla uyuşmuyor.')
    }
    if (value.cash !== currentReport.endingCash) {
      return invalid('Kapanmış ayın kasası raporla uyuşmuyor.')
    }
  } else {
    if (
      previousEndingCash !== null &&
      value.monthStartingCash !== previousEndingCash
    ) {
      return invalid('Ay başı kasa tutarı önceki raporla uyuşmuyor.')
    }
    if (phase === 'collection' && paid) {
      const expectedCash = safeAdd(value.monthStartingCash, INVOICE_AMOUNT)
      if (expectedCash === null || value.cash !== expectedCash) {
        return invalid('Tahsil edilmiş faturanın kasa tutarı tutarsız.')
      }
    } else if (value.cash !== value.monthStartingCash) {
      return invalid('Kasa tutarı ay başı tutarıyla uyuşmuyor.')
    }
  }

  return { ok: true, state: value as unknown as GameState }
}

/**
 * Small display helper. 570000 -> "5.700,00 TL".
 */
export function formatMoney(minorUnits: number): string {
  if (!Number.isSafeInteger(minorUnits)) {
    return 'Geçersiz tutar'
  }
  const sign = minorUnits < 0 ? '-' : ''
  const absolute = Math.abs(minorUnits)
  const major = Math.floor(absolute / CURRENCY.minorUnitsPerMajor)
  const minor = absolute % CURRENCY.minorUnitsPerMajor
  const grouped = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${grouped},${String(minor).padStart(2, '0')} ${CURRENCY.name}`
}
