/** Game state, actions, constants and the small state helpers. */
import type { StaffId } from '../portfolio/staff'
import type { Course, FounderArchetype } from '../management'
import type { Look } from '../look'
import type { ModuleId } from '../dev'
import type { EventChoice } from '../events'
import type { SpecialtyId } from '../portfolio/specialty'
import { MINIMUM_WAGE, FOUNDER_DRAW, OFFICES } from '../economy'
import { catalogEntry, feeFor } from '../portfolio/catalog'
import type { Portfolio } from '../portfolio/model'
import type { PayrollChange } from '../portfolio/month'
import type { RenewalChoice } from '../portfolio/renewal'
import type { ComputerId, DecorId, PerkId, PieceId } from '../shop'
import type { RestructureNotice } from '../portfolio/restructuring'
import type { BenefitId, CertId, DocId } from '../portfolio/spendingRules'
import type { Career } from '../goals/career'
import type { CreateRequest } from '../portfolio/recruiting'
import type { CardId } from '../portfolio/negotiation'
import type { Clock } from './clock'
import { DEFAULT_ORDERS, type Orders } from './orders'
import type { AwaySummary } from './summary'

/** Before the first contract is signed. Every later month runs in the portfolio loop (see PORTFOLIO_PHASES). */
export const PHASES = ['offer'] as const

/**
 * `monthReport` exists only in step mode (bots, tests, scenarios): between closing a month with `WORK_WEEK` and
 * starting the next with `NEXT_MONTH`. With the clock running a month closes and the next starts in one `TICK`.
 */
export const PORTFOLIO_PHASES = ['week', 'monthReport'] as const

export type Phase = (typeof PHASES)[number] | (typeof PORTFOLIO_PHASES)[number]

export const CLIENT = {
  id: 'client-mavi-firin',
  name: 'Mavi Fırın',
} as const

const defaultClient = catalogEntry('mavi-firin')!
export const INVOICE_AMOUNT = feeFor(defaultClient, defaultClient.payrolls)
export const MONTHLY_RENT = OFFICES[1].rent
export const FOUNDER_MONTHLY_EXPENSE = FOUNDER_DRAW[1]
export const STARTING_CASH = 42_000_000

export const PAYROLL_EMPLOYEE_NAME = 'Mavi Fırın Çalışanı'

/** Catalog clients the player may pick as the very first client. */
export const STARTER_IDS = ['mavi-firin', 'cicek-atolyesi', 'yildiz-kuafor', 'yesil-oto', 'ege-kirtasiye'] as const
export const starterClient = (catalogId: string) => ({ id: `client-${catalogId}`, name: catalogEntry(catalogId)?.name ?? CLIENT.name })
export const starterCatalogId = (clientId: string) => clientId.replace(/^client-/, '')

export const PAYROLL_WORKSHEET = {
  basePay: MINIMUM_WAGE,
  bonus: 275_000,
  deductions: 440_000,
  net: MINIMUM_WAGE + 275_000 - 440_000,
} as const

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
  documentIssue: null
  calculatedNet: null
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
export const FOUNDER_SKINS = [1, 2, 3, 4, 5, 6] as const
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
  archetype?: FounderArchetype
  hairstyle?: number
  outfit?: number
  glasses?: boolean
  // Look v2: each part optional on its own (see lookOf).
  pattern?: number
  top?: number
  brows?: number
  beard?: number
  scarf?: number
  frame?: number
  accessory?: number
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
  payrollNotice?: PayrollChange[]
  restructureNotice?: RestructureNotice
  /** The real-time clock; absent until the contract is signed with a time or the app first reports a return (step mode until then). */
  clock?: Clock
  /** Standing orders: what the office does on its own while the player is away. */
  orders: Orders
  /** What happened while the player was away, until acknowledged. */
  away?: AwaySummary
  /** Ad-free VIP (a later wallet task sets it): shorter months and a longer offline limit. */
  vip?: true
  /** Records the goals read (best runs and peaks, the yearly ceremonies); absent until the first month closes. */
  career?: Career
}

/** Time actions: `now` is the device time in epoch ms; `utcOffset` the device's minutes east of UTC (for the real day). */
export type ClockAction =
  | { type: 'TICK'; now: number; utcOffset?: number } // utcOffset: read by the account layer (the hour a month closed)
  | { type: 'APP_PAUSE'; now: number }
  | { type: 'APP_RESUME'; now: number; utcOffset?: number } // utcOffset: read by the account layer (the week a ceremony pays in)
  | { type: 'COFFEE_BREAK'; now: number }
  | { type: 'AD_SKIP'; now: number; utcOffset?: number }
  | { type: 'END_VACATION'; now: number }
  | { type: 'CLAIM_AWAY_BONUS'; now: number; utcOffset?: number }
  | { type: 'SECOND_CHANCE'; now: number; utcOffset?: number } // rewarded ad: the client who just walked away, one more round
  | { type: 'ACK_AWAY_SUMMARY' }
  | { type: 'SET_ORDERS'; orders: Partial<Orders> }
  | { type: 'SET_VIP'; on: boolean }

/**
 * Time actions paid with Kaşe. Only the account reducer (src/account/accountReducer.ts) sends them, after taking the
 * payment from the wallet in the same step; `kase` is the amount it took and the game checks it against the price.
 * Screens cannot send them: they are not part of `GameAction`.
 */
export type PaidClockAction =
  | { type: 'FINISH_MONTH'; now: number; kase: number } // kase: finishCost at that moment
  | { type: 'START_VACATION'; now: number; days: number; kase: number } // kase: VACATION_KASE

/**
 * People services paid with Kaşe (E1, src/game/peopleActions.ts). Like PaidClockAction only the account reducer sends
 * them (src/account/paidPeople.ts); `kase` is the amount it took.
 */
export type PaidPeopleAction =
  | { type: 'REFRESH_CANDIDATES'; kase: number }
  | { type: 'REFERENCE_CHECK'; candidateId: string; kase: number }
  | { type: 'HEADHUNT'; specialty: SpecialtyId; minRarity: 'rare' | 'epic'; kase: number }
  | { type: 'CREATE_EMPLOYEE'; request: CreateRequest; kase: number }
  | { type: 'SECOND_INTERN'; kase: number }
  | { type: 'HIRE_TEKIR'; kase: number } // Tekir Abi, an account unlock: `kase` is his price, paid now or on an earlier game
  | { type: 'CAREER_FAIR'; kase: number } // Derya Hanım's career fair
  | PaidCastAction

/**
 * The named cast's Kaşe services (E3, src/game/castActions.ts, prices in castRules.ts CAST_KASE). Bought on the cast
 * cards through BUY_PEOPLE like the other people services; the brew and the cat are account unlocks like Tekir Abi.
 */
export type PaidCastAction =
  | { type: 'CEM_NIGHT'; kase: number } // Cem's night maintenance: the whole team's capacity this month
  | { type: 'KOKSAL_ADVISOR'; kase: number } // Köksal Bey consults from outside (floor 3) for ADVISOR.months
  | { type: 'TEKIR_BREW'; kase: number } // Tekir Abi's special brew (an account unlock)
  | { type: 'TEKIR_CAT'; kase: number } // Tekir's cat comes to the office (an account unlock)

/**
 * Sales services paid with Kaşe (F1, src/game/salesActions.ts). Only the account reducer sends them
 * (src/account/paidSales.ts); `kase` is the amount it took.
 */
export type PaidSalesAction =
  | { type: 'PREP_FILE'; id: string; kase: number } // the client's card before the table
  | { type: 'RECALL_LEAD'; id: string; kase: number } // Elif's reminder call: a lapsed lead comes back
  | { type: 'FIND_LEAD'; kase: number } // one new lead, once a month
  | { type: 'KOKSAL_AGAIN'; kase: number } // Köksal Bey's card back in the hand of the talk at the table

/** What screens, bots and tests may send. */
export type GameAction = StepAction | ClockAction
/** Everything the game reducer accepts. */
export type CoreAction = GameAction | PaidClockAction | PaidPeopleAction | PaidSalesAction

export type StepAction =
  | {
      type: 'SET_PROFILE'
      companyName: string
      founderName: string
      style: FounderStyle
      skin: FounderSkin
      hair?: number
      archetype?: FounderArchetype
      hairstyle?: number
      outfit?: number
      glasses?: boolean
      pattern?: number
      top?: number
      brows?: number
      beard?: number
      scarf?: number
      frame?: number
      accessory?: number
    }
  | { type: 'SET_EMPLOYEE_LOOK'; employeeId: string; look: Look | null }
  | { type: 'ACCEPT_OFFER'; offerId: string }
  | { type: 'OFFER_PREPAYMENT'; clientId: string }
  | { type: 'DROP_CLIENT'; clientId: string }
  | { type: 'SET_PROGRAM'; on: boolean }
  | { type: 'HIRE_BULK'; level: number; count: number; computer?: ComputerId }
  | { type: 'HIRE_EMPLOYEE'; candidateId: string; computer?: ComputerId } // computer omitted: 'none'
  | { type: 'FIRE_EMPLOYEE'; employeeId: string }
  | { type: 'READVERTISE' } // the pool drawn again for TL (recruiting.ts, READVERTISE)
  | { type: 'UPGRADE_OFFICE' }
  | { type: 'BUY_PERK'; perkId: PerkId }
  | { type: 'BUY_PIECE'; person: string; piece: PieceId } // person: 'founder' or an employee id
  | { type: 'BUY_COMPUTER'; person: string; computer: 'used' | 'new' }
  | { type: 'COMPLETE_GEAR'; person?: string } // omitted: the whole team and the founder
  | { type: 'TRAIN'; target: string; course?: Course } // 'founder' or an employee id
  | { type: 'HAPPY_HOUR' }
  | { type: 'BUY_DECOR'; decorId: DecorId }
  | { type: 'WORK_WEEK' }
  | { type: 'RESOLVE_EVENT'; choice: EventChoice }
  | { type: 'ACCEPT_CLIENT'; now?: number } // with `now` the clock starts with the contract
  | { type: 'SET_STARTER'; catalogId: string }
  | { type: 'HIRE_STAFF'; staff: StaffId } // a named staff member (staff.ts): no fee, pay from this month
  | { type: 'DISMISS_STAFF'; staff: StaffId }
  | { type: 'PET_CAT' } // Tekir's cat was petted (counts toward "Tekir'in dostu")
  | { type: 'HIRE_DEV'; candidateId: string }
  | { type: 'FIRE_DEV'; devId: string }
  | { type: 'START_PROGRAM' }
  | { type: 'START_MODULE'; moduleId: ModuleId }
  | { type: 'BUY_LATE'; itemId: string }
  | { type: 'SET_BENEFIT'; benefit: BenefitId; on: boolean } // team-wide, billed per person every month
  | { type: 'BUY_CERTIFICATE'; employeeId: string; cert: CertId }
  | { type: 'SET_MARKETING'; step: number } // 0..MAX_MARKETING, billed every month
  | { type: 'BUY_DOCUMENT'; doc: DocId }
  | { type: 'TAKE_LOAN'; product: 'kobi' | 'kosgeb'; amount: number; months?: number } // E4: months for KOBİ (12/24/36)
  | { type: 'REPAY_LOAN'; loanId: string; amount?: number } // amount omitted: pay it off
  | { type: 'BUY_BUILDING'; financing: 'loan' | 'cash'; floating?: boolean } // floors 4 and 5
  | { type: 'SELL_BUILDING' }
  | { type: 'OPEN_BRANCH'; cityId: string; candidateId: string }
  | { type: 'SET_MANAGER'; candidateId: string }
  | { type: 'FIX_BRANCH' }
  | { type: 'SET_INSURANCE'; insured: boolean }
  | { type: 'PLAN_LEAVE'; employeeId: string; month: number }
  | { type: 'SET_TEA'; level: number }
  | { type: 'SET_OVERTIME'; level: number }
  | { type: 'NEGOTIATE'; clientId: string; ask: number }
  | { type: 'RENEW_CONTRACT'; clientId: string; choice: RenewalChoice }
  | { type: 'OPEN_TABLE'; id: string } // F1: a lead (offer id) or, in January or at a renewal, a client
  | { type: 'PLAY_CARD'; card: CardId } // a card from the hand of the talk at the table
  | { type: 'DECLINE_LEAD'; id: string }
  | { type: 'SUBMIT_TENDER'; id: string; price: number; guarantee: boolean; extras: number }
  | { type: 'FAIR_STAND'; fairId: string; size: number; taps: number[] } // the visitors tapped (standVisitors indices)
  | { type: 'SET_SALES'; employeeId: string; on: boolean } // the sales department (floor 3+, sales corner)
  | { type: 'ASSIGN_CLIENT'; clientId: string; personId: string | null; partnerId?: string }
  | { type: 'SET_DEPARTMENT'; specialty: SpecialtyId; managerId: string | null }
  | { type: 'AUTO_ASSIGN' }
  | { type: 'CLEAR_ASSIGN' }
  | { type: 'NEXT_MONTH' }
  | { type: 'ACK_PAYROLL_NOTICE' }
  | { type: 'ACK_RESTRUCTURE' }
  | { type: 'ACK_CEREMONY' } // the latest "Yılın Bordrocusu" result has been shown

export type GameStateValidation =
  | { ok: true; state: GameState }
  | { ok: false; reason: string }

export function invoiceIdForMonth(month: number): string {
  return `invoice-m${month}`
}

export function payrollIdForMonth(month: number): string {
  return `payroll-m${month}`
}

export function safeAdd(left: number, right: number): number | null {
  const result = left + right
  return Number.isSafeInteger(result) ? result : null
}

export function safeSubtract(left: number, right: number): number | null {
  const result = left - right
  return Number.isSafeInteger(result) ? result : null
}

export function makeFeedback(
  kind: FeedbackKind,
  code: string,
  message: string,
): GameFeedback {
  return { kind, code, message }
}

export function withFeedback(
  state: GameState,
  kind: FeedbackKind,
  code: string,
  message: string,
): GameState {
  return { ...state, feedback: makeFeedback(kind, code, message) }
}

export function rejected(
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
    orders: { ...DEFAULT_ORDERS },
    feedback: makeFeedback(
      'info',
      'OFFER_READY',
      'İlk müşterini seç ve sözleşmeyi imzala.',
    ),
  }
}
