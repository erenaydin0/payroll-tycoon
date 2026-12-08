/**
 * Credit and debt (E4, MOBIL_GECIS.md 4.15) and the office building (4.8): the products, the credit score and its
 * bands, the rates (the central bank's policy rate of bank.ts plus a spread), the month close's interest and
 * instalments, and the building's price, upkeep and sale. Pure: the month close, the forecast, the actions, the
 * selector (credit.ts) and the bots call these functions; nothing here is copied elsewhere.
 *
 * Rates are yearly, in basis points (1 % = 100), quoted like a bank does: the monthly rate is the yearly one / 12.
 */
import { policyRate } from '../bank'
import { minimumWage } from '../economy'
import { hasKeys, isInt, isPlainObject } from '../guards'
import { priceIndex, priced, yearOf } from '../inflation'
import type { OfficeLevel, Portfolio, PortfolioReport } from './model'
import { mulberry32 } from './random'

// ---------------------------------------------------------------- state
export const LOAN_PRODUCTS = ['kobi', 'invest', 'kosgeb'] as const
export type LoanProduct = (typeof LOAN_PRODUCTS)[number]
export const PRODUCT_IDS = ['kmh', ...LOAN_PRODUCTS] as const
export type ProductId = (typeof PRODUCT_IDS)[number]

export interface Loan {
  id: string
  product: LoanProduct
  taken: number // month it was signed
  amount: number // principal borrowed (kuruş)
  balance: number // principal still owed
  months: number // instalments still to pay (grace months not counted)
  grace: number // closes left with nothing to pay (KOSGEB)
  rate: number // yearly rate (basis points) the current instalment is worked out at
  spread?: number // floating loans only: basis points over the policy rate; the rate follows it every January
  instalment: number
  missed?: number // instalments of this loan missed in a row
}

/** The office floor the company owns (4 or 5): no rent while it stays there. */
export interface Building {
  level: 4 | 5
  since: number // month bought
  price: number // what was paid for it (kuruş, at that year's prices)
}

export interface Credit {
  score: number // 0..SCORE_MAX
  loans: Loan[]
  next: number // the next loan's number
  kosgebAt?: number // month of the latest KOSGEB application
  building?: Building
}

/** Credit cash moved during the month (the close books it): loans drawn, paid down early, building bought (+) or sold (−). */
export interface CreditFlow {
  drawn: number
  repaid: number
  property: number
}

/** The credit lines of a month report. Costs are expenses (they lower the taxable profit); the rest moves cash. */
export interface CreditLines {
  limit: number // overdraft (KMH) limit at the close; 0 when the player switched the overdraft off
  kmh: number // overdraft interest on the opening deficit inside the limit
  interest: number // loan interest accrued
  late: number // late interest on the opening deficit beyond the limit (unpaid tax, SGK and bills)
  unpaid: number // the interest of missed instalments: an expense not paid in cash (added to the loan)
  principal: number // principal repaid with the instalments
  paid: number // instalments paid
  missed: number // instalments missed
  drawn: number
  repaid: number
  property: number
  score: number // the credit score after this close
}

export const NO_FLOW: CreditFlow = { drawn: 0, repaid: 0, property: 0 }

// ---------------------------------------------------------------- score
export const SCORE_MAX = 1_900
/** A new company: no history, the middle of the "Az riskli" band, so the products start at their base rates. */
export const SCORE_START = 1_100
/** Clean closes alone lift the score only up to here: "İyi" and "Çok iyi" need loans repaid on time. */
export const CLEAN_CAP = 1_499
export const SCORE = {
  clean: 3, // a close with no overdraft used and nothing missed
  paid: 2, // per instalment paid on time
  missed: -80, // per instalment missed
  late: -50, // the close ended beyond the overdraft limit: tax, SGK or bills paid late
  kmhLow: -4, // the overdraft was in use at the close
  kmhMid: -10, // ...more than half of it
  kmhHigh: -20, // ...more than 80 % of it
  restructure: -300,
} as const

export const SCORE_BANDS = [
  { id: 'worst', label: 'En riskli', min: 0, rate: 1_200, limit: 50 },
  { id: 'risky', label: 'Orta riskli', min: 700, rate: 600, limit: 75 },
  { id: 'fair', label: 'Az riskli', min: 1_100, rate: 0, limit: 100 },
  { id: 'good', label: 'İyi', min: 1_500, rate: -300, limit: 125 },
  { id: 'best', label: 'Çok iyi', min: 1_700, rate: -600, limit: 150 },
] as const
export type ScoreBand = (typeof SCORE_BANDS)[number]

export function scoreBand(score: number): ScoreBand {
  return [...SCORE_BANDS].reverse().find((band) => score >= band.min) ?? SCORE_BANDS[0]
}

export const clampScore = (score: number) => Math.max(0, Math.min(SCORE_MAX, score))

export interface ScoreReason { text: string; points: number }

/** What one close does to the score, with the reasons in words (the selector shows them). */
export function scoreChange(score: number, close: { paid: number; missed: number; endingCash: number; limit: number }): { score: number; reasons: ScoreReason[] } {
  const reasons: ScoreReason[] = []
  const used = Math.max(0, -close.endingCash)
  if (close.paid > 0) reasons.push({ text: `${close.paid} taksit zamanında ödendi`, points: close.paid * SCORE.paid })
  if (close.missed > 0) reasons.push({ text: `${close.missed} taksit ödenemedi`, points: close.missed * SCORE.missed })
  if (used > close.limit) reasons.push({ text: 'Ay, esnek hesap limitinin de altında kapandı: vergi ve SGK gecikti', points: SCORE.late })
  else if (used > 0) {
    const share = used * 100 / Math.max(1, close.limit)
    reasons.push(share > 80 ? { text: 'Esnek hesabın %80\'inden fazlası kullanıldı', points: SCORE.kmhHigh }
      : share > 50 ? { text: 'Esnek hesabın yarısından fazlası kullanıldı', points: SCORE.kmhMid }
      : { text: 'Ay esnek hesapla kapandı', points: SCORE.kmhLow })
  }
  if (used === 0 && close.missed === 0 && score < CLEAN_CAP) reasons.push({ text: 'Borçsuz ve gecikmesiz bir ay', points: Math.min(SCORE.clean, CLEAN_CAP - score) })
  return { score: clampScore(score + reasons.reduce((sum, r) => sum + r.points, 0)), reasons }
}

// ---------------------------------------------------------------- products and rates
/** Spreads over the policy rate (yearly basis points) before the score band. */
export const SPREAD: Record<ProductId, number> = { kmh: 2_400, kobi: 1_400, invest: 800, kosgeb: 0 }
/** A floating investment loan starts this much below the fixed rate; then it follows every January's policy rate. */
export const FLOATING_DISCOUNT = 200
/**
 * The bank's minimum margin: no fixed rate (KMH, KOBİ, investment) is ever below the policy rate plus this, after
 * the score band and Köksal Bey. A floating loan is the fixed rate less FLOATING_DISCOUNT, so it stays at least
 * RATE_FLOOR_MARGIN − FLOATING_DISCOUNT (1 point) over the policy rate, also when it is re-priced each January.
 * Deposits earn the policy rate (bank.ts), so borrowing always costs more than the cash earns. KOSGEB is the one
 * exception: a small, interest-free state support on floors 2–3.
 */
export const RATE_FLOOR_MARGIN = 300
/** The smallest spread a floating loan keeps over the policy rate. */
export const FLOATING_FLOOR_MARGIN = RATE_FLOOR_MARGIN - FLOATING_DISCOUNT
/** Köksal Bey (floor 4) knows the bankers: every rate this much lower. */
export const KOKSAL_DISCOUNT = 600
/** The opening deficit beyond the overdraft limit (or all of it with the overdraft off) costs the overdraft rate plus this. */
export const LATE_SPREAD = 1_200
/** A missed instalment adds this percent of it to the loan as a late fee. */
export const MISSED_FEE_PERCENT = 3

export const PRODUCTS: Record<ProductId, { label: string; floor: OfficeLevel; maxFloor: OfficeLevel; minScore: number; terms: readonly number[]; purpose: string }> = {
  kmh: { label: 'Esnek hesap (KMH)', floor: 1, maxFloor: 5, minScore: 0, terms: [], purpose: 'Kasa eksiye düşünce kendiliğinden devreye girer.' },
  kobi: { label: 'KOBİ kredisi', floor: 2, maxFloor: 5, minScore: 700, terms: [12, 24, 36], purpose: 'İşe alım dalgası, ekipman, taşınma.' },
  invest: { label: 'Yatırım kredisi', floor: 4, maxFloor: 5, minScore: 1_100, terms: [60], purpose: 'Ofis binasını satın almak.' },
  kosgeb: { label: 'KOSGEB desteği', floor: 2, maxFloor: 3, minScore: 700, terms: [24], purpose: 'Faizsiz destek: 6 ay ödemesiz, sonra 18 taksit.' },
}

/** KMH: one average month of income. KOBİ: three times the average of the last six months. */
export const KMH_MONTHS = 3 // closes averaged for the overdraft limit
export const KOBI_WINDOW = 6
export const KOBI_MULTIPLE = 3
/** KOSGEB: up to this much (first-year prices), interest free, 6 months grace, once every 12 months. */
export const KOSGEB = { amount: 50_000_000, grace: 6, months: 18, every: 12, minChance: 10, maxChance: 90 }
/** The smallest loan a bank writes: one minimum wage. */
export const MIN_LOAN_WAGES = 1

type ScorePortfolio = Pick<Portfolio, 'credit' | 'koksal'>

export const creditOf = (pf: Pick<Portfolio, 'credit'>): Credit => pf.credit ?? { score: SCORE_START, loans: [], next: 1 }

/**
 * A product's yearly rate in basis points for this company in `month` (fixed loans keep the rate they were signed at),
 * and whether the bank's floor (policy + RATE_FLOOR_MARGIN) set it: then a better band or Köksal Bey lowers it no further.
 */
export function productRateQuote(pf: ScorePortfolio & Pick<Portfolio, 'seed'>, month: number, product: ProductId, floating = false): { rate: number; floorBound: boolean } {
  if (product === 'kosgeb') return { rate: 0, floorBound: false }
  const policy = policyRate(pf.seed, yearOf(month)) * 100
  const base = policy + SPREAD[product] + scoreBand(creditOf(pf).score).rate - (pf.koksal ? KOKSAL_DISCOUNT : 0)
  const fixed = Math.max(policy + RATE_FLOOR_MARGIN, base)
  return { rate: fixed - (floating ? FLOATING_DISCOUNT : 0), floorBound: base < policy + RATE_FLOOR_MARGIN }
}

export const productRate = (pf: ScorePortfolio & Pick<Portfolio, 'seed'>, month: number, product: ProductId, floating = false): number =>
  productRateQuote(pf, month, product, floating).rate

const average = (values: number[]) => values.length === 0 ? 0 : Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
const recentIncome = (pf: Pick<Portfolio, 'history'>, n: number) => average(pf.history.slice(-n).map((report) => report.income))

/** The overdraft limit: one month of recent income, scaled by the score band. */
export function kmhLimit(pf: Pick<Portfolio, 'history' | 'credit'>): number {
  return Math.round(recentIncome(pf, KMH_MONTHS) * scoreBand(creditOf(pf).score).limit / 100)
}

/** What can still be borrowed as a KOBİ loan: three months of recent income, scaled by the band, less what is owed on them. */
export function kobiLimit(pf: Pick<Portfolio, 'history' | 'credit'>): number {
  const owed = creditOf(pf).loans.filter((loan) => loan.product === 'kobi').reduce((sum, loan) => sum + loan.balance, 0)
  return Math.max(0, Math.round(recentIncome(pf, KOBI_WINDOW) * KOBI_MULTIPLE * scoreBand(creditOf(pf).score).limit / 100) - owed)
}

export const kosgebAmount = (seed: number, month: number) => priced(KOSGEB.amount, priceIndex(seed, month))
export const minLoan = (seed: number, month: number) => minimumWage(priceIndex(seed, month)) * MIN_LOAN_WAGES

/** KOSGEB approves by reputation: the chance in percent. */
export const kosgebChance = (reputation: number) => Math.max(KOSGEB.minChance, Math.min(KOSGEB.maxChance, Math.round(reputation)))
/** The seeded approval roll of an application in `month`. */
export function kosgebApproved(seed: number, month: number, reputation: number): boolean {
  return mulberry32((seed * 48_271 + month * 69_621 + 7) >>> 0)() * 100 < kosgebChance(reputation)
}
/** The first month a new KOSGEB application is accepted. */
export const kosgebNext = (credit: Credit) => credit.kosgebAt === undefined ? 0 : credit.kosgebAt + KOSGEB.every

/** The fixed instalment paying `principal` off in `months` at a yearly rate (basis points). */
export function annuity(principal: number, rate: number, months: number): number {
  if (months <= 0) return principal
  const r = rate / 120_000
  return r === 0 ? Math.ceil(principal / months) : Math.ceil(principal * r / (1 - Math.pow(1 + r, -months)))
}

export const monthlyInterest = (balance: number, rate: number) => Math.round(balance * rate / 120_000)

/** A new loan signed in `month`. */
export function newLoan(credit: Credit, product: LoanProduct, month: number, amount: number, months: number, rate: number, spread?: number): Loan {
  const grace = product === 'kosgeb' ? KOSGEB.grace : 0
  const paying = product === 'kosgeb' ? KOSGEB.months : months
  return { id: `L${credit.next}`, product, taken: month, amount, balance: amount, months: paying, grace, rate, ...(spread !== undefined && { spread }), instalment: annuity(amount, rate, paying) }
}

/** The instalment a loan asks at the close of `month` (0 in grace), at its rate for that month. */
export function loanDue(loan: Loan, seed: number, month: number): { rate: number; instalment: number; interest: number; due: number } {
  const rate = loan.spread !== undefined ? policyRate(seed, yearOf(month)) * 100 + loan.spread : loan.rate
  const instalment = rate === loan.rate ? loan.instalment : annuity(loan.balance, rate, loan.months)
  if (loan.grace > 0) return { rate, instalment, interest: 0, due: 0 }
  const interest = monthlyInterest(loan.balance, rate)
  return { rate, instalment, interest, due: loan.months <= 1 ? loan.balance + interest : Math.min(instalment, loan.balance + interest) }
}

export const loanDebt = (pf: Pick<Portfolio, 'credit'>) => creditOf(pf).loans.reduce((sum, loan) => sum + loan.balance, 0)

// ---------------------------------------------------------------- building
/** ~150.000 TL/m² (first-year prices): Yönetim katı 105 mn TL, Genel merkez 375 mn TL, 62,5 months of rent each. */
export const BUILDING_PRICE: Record<4 | 5, number> = { 4: 10_500_000_000, 5: 37_500_000_000 }
export const BUILDING_FLOORS = [4, 5] as const
/** Down payment with an investment loan; the loan pays the rest over 60 months. */
export const DOWN_PAYMENT_PERCENT = 20
/** Title deed fee and costs on a purchase (an expense of the month); the same share is lost when selling. */
export const BUILDING_FEE_PERCENT = 4
export const SALE_COST_PERCENT = 4
/** Upkeep, insurance and property tax: per mille of the building's value every month. */
export const UPKEEP_PERMILLE = 1.5

export const isBuildingFloor = (level: number): level is 4 | 5 => level === 4 || level === 5
/** The building's value in `month`: its price at that year's prices (it rises with inflation every January). */
export const buildingValue = (seed: number, month: number, level: 4 | 5) => priced(BUILDING_PRICE[level], priceIndex(seed, month))
export const buildingFee = (price: number) => Math.round(price * BUILDING_FEE_PERCENT / 100)
export const downPayment = (price: number) => Math.round(price * DOWN_PAYMENT_PERCENT / 100)
export const buildingSale = (seed: number, month: number, level: 4 | 5) => {
  const value = buildingValue(seed, month, level)
  return value - Math.round(value * SALE_COST_PERCENT / 100)
}

/** The building the company sits in, if it owns it. */
export function ownedBuilding(pf: Pick<Portfolio, 'credit' | 'level'>): Building | undefined {
  const building = pf.credit?.building
  return building && building.level === pf.level ? building : undefined
}

export const buildingUpkeep = (pf: Pick<Portfolio, 'credit' | 'level' | 'seed'>, month: number) => {
  const building = ownedBuilding(pf)
  return building ? Math.round(buildingValue(pf.seed, month, building.level) * UPKEEP_PERMILLE / 1_000) : 0
}

/**
 * What counts toward a move's cash term besides the cash: the building at its book value (the price paid, less the
 * sale cost; it is sold when moving, and the gain over that comes in as cash with the move) less every loan still
 * owed. Borrowed money is not the company's own: credit cannot shortcut the floors. Counting the building's market
 * value instead put the buying bot 12–19 months ahead of the renting one on floor 5 (inflation alone lifted it).
 */
export function netCredit(pf: Pick<Portfolio, 'credit' | 'level'>): number {
  const building = ownedBuilding(pf)
  return (building ? building.price - Math.round(building.price * SALE_COST_PERCENT / 100) : 0) - loanDebt(pf)
}

// ---------------------------------------------------------------- the month close
export interface CreditPlan {
  limit: number
  kmh: number
  late: number
  interest: number // every loan's interest this close (paid or not)
  cost: number // kmh + late + interest: expenses of the month
}

/** The close's credit costs, known before anything is paid: interest on the opening deficit and on the loans. */
export function creditPlan(pf: Pick<Portfolio, 'credit' | 'koksal' | 'seed' | 'history'>, month: number, openingCash: number, overdraft: boolean): CreditPlan {
  const limit = overdraft ? kmhLimit(pf) : 0
  const deficit = Math.max(0, -openingCash)
  const inside = Math.min(deficit, limit)
  const kmhRate = productRate(pf, month, 'kmh')
  const kmh = monthlyInterest(inside, kmhRate)
  const late = monthlyInterest(deficit - inside, kmhRate + LATE_SPREAD)
  const interest = creditOf(pf).loans.reduce((sum, loan) => sum + loanDue(loan, pf.seed, month).interest, 0)
  return { limit, kmh, late, interest, cost: kmh + late + interest }
}

/**
 * Pays the instalments from `cash` (the cash at the close before them, after tax), in the order the loans were signed:
 * an instalment is paid when the cash stays at or above minus the overdraft limit afterwards, otherwise it is
 * missed (its interest and a late fee are added to the loan, the term stays). Then the score moves.
 */
export function settleCredit(pf: Pick<Portfolio, 'credit' | 'seed' | 'creditFlow'>, month: number, plan: CreditPlan, cash: number): { credit: Credit; lines: CreditLines; cash: number } {
  const credit = creditOf(pf)
  let left = cash
  let principal = 0
  let unpaid = 0
  let paid = 0
  let missed = 0
  const loans: Loan[] = []
  for (const loan of credit.loans) {
    const due = loanDue(loan, pf.seed, month)
    if (loan.grace > 0) {
      loans.push({ ...loan, grace: loan.grace - 1 })
      continue
    }
    if (left - due.due >= -plan.limit) {
      left -= due.due
      principal += due.due - due.interest
      paid += 1
      const balance = loan.balance - (due.due - due.interest)
      const { missed: _clear, ...rest } = loan
      if (balance > 0) loans.push({ ...rest, balance, months: loan.months - 1, rate: due.rate, instalment: due.instalment })
    } else {
      unpaid += due.interest
      missed += 1
      const balance = loan.balance + due.interest + Math.round(due.due * MISSED_FEE_PERCENT / 100)
      loans.push({ ...loan, balance, rate: due.rate, instalment: annuity(balance, due.rate, loan.months), missed: (loan.missed ?? 0) + 1 })
    }
  }
  const { score } = scoreChange(credit.score, { paid, missed, endingCash: left, limit: plan.limit })
  const flow = pf.creditFlow ?? NO_FLOW
  return {
    credit: { ...credit, score, loans },
    cash: left,
    lines: { limit: plan.limit, kmh: plan.kmh, interest: plan.interest, late: plan.late, unpaid, principal, paid, missed, ...flow, score },
  }
}

/** Credit cash of the month so far: what the in-month cash check adds. */
export const flowNet = (flow: CreditFlow | undefined) => flow ? flow.drawn - flow.repaid - flow.property : 0

/** A close is "distressed" when it ended beyond the overdraft limit or missed an instalment: three in a row restructure. */
export function distressed(report: Pick<PortfolioReport, 'endingCash' | 'credit'>): boolean {
  return report.endingCash < -(report.credit?.limit ?? 0) || (report.credit?.missed ?? 0) > 0
}

/** The policy rate change of a January (percent points), or null for another month or no change. */
export function policyChange(seed: number, month: number): { from: number; to: number } | null {
  if ((month - 1) % 12 !== 0 || month < 13) return null
  const from = policyRate(seed, yearOf(month) - 1)
  const to = policyRate(seed, yearOf(month))
  return from === to ? null : { from, to }
}

/** The policy rate decision of a January in words, or null (the selector and the return summary show it). */
export function rateNews(seed: number, month: number, floating = false): string | null {
  const change = policyChange(seed, month)
  if (!change) return null
  return `Merkez Bankası kararı: politika faizi %${change.from} → %${change.to}.${floating ? ' Değişken faizli kredinin taksiti yeni faizle hesaplanır.' : ' Yeni krediler yeni faizle verilir.'}`
}

// ---------------------------------------------------------------- validation
const isLoan = (value: unknown, month: number): value is Loan =>
  isPlainObject(value) && hasKeys(value, ['id', 'product', 'taken', 'amount', 'balance', 'months', 'grace', 'rate', 'instalment'], ['spread', 'missed']) &&
  typeof value.id === 'string' && /^L\d+$/.test(value.id) && (LOAN_PRODUCTS as readonly unknown[]).includes(value.product) &&
  isInt(value.taken) && value.taken >= 1 && value.taken <= month && isInt(value.amount) && value.amount > 0 &&
  isInt(value.balance) && value.balance > 0 && isInt(value.months) && value.months >= 1 && value.months <= 120 &&
  isInt(value.grace) && value.grace >= 0 && value.grace <= KOSGEB.grace && (value.grace === 0 || value.product === 'kosgeb') &&
  isInt(value.rate) && value.rate >= 0 && value.rate <= 100_000 && (value.product !== 'kosgeb' || value.rate === 0) &&
  isInt(value.instalment) && value.instalment > 0 &&
  (value.spread === undefined || (isInt(value.spread) && value.spread >= FLOATING_FLOOR_MARGIN && value.product === 'invest')) &&
  (value.missed === undefined || (isInt(value.missed) && value.missed >= 1))

export function isValidCredit(value: unknown, month: number, level: OfficeLevel): value is Credit {
  if (!isPlainObject(value) || !hasKeys(value, ['score', 'loans', 'next'], ['kosgebAt', 'building'])) return false
  if (!isInt(value.score) || value.score < 0 || value.score > SCORE_MAX || !isInt(value.next) || value.next < 1) return false
  if (!Array.isArray(value.loans) || value.loans.length > 20 || !value.loans.every((loan) => isLoan(loan, month))) return false
  const ids = value.loans.map((loan) => loan.id)
  if (new Set(ids).size !== ids.length || ids.some((id) => Number(id.slice(1)) >= Number(value.next))) return false
  if (value.kosgebAt !== undefined && (!isInt(value.kosgebAt) || value.kosgebAt < 1 || value.kosgebAt > month)) return false
  const b = value.building
  return b === undefined || (isPlainObject(b) && hasKeys(b, ['level', 'since', 'price'], []) && (b.level === 4 || b.level === 5) && b.level <= level &&
    isInt(b.since) && b.since >= 1 && b.since <= month && isInt(b.price) && b.price > 0)
}

export function isValidFlow(value: unknown): value is CreditFlow {
  return isPlainObject(value) && hasKeys(value, ['drawn', 'repaid', 'property'], []) &&
    isInt(value.drawn) && value.drawn >= 0 && isInt(value.repaid) && value.repaid >= 0 && isInt(value.property)
}

export function isValidCreditLines(value: unknown): value is CreditLines {
  if (!isPlainObject(value) || !hasKeys(value, ['limit', 'kmh', 'interest', 'late', 'unpaid', 'principal', 'paid', 'missed', 'drawn', 'repaid', 'property', 'score'], [])) return false
  return ['limit', 'kmh', 'interest', 'late', 'unpaid', 'principal', 'paid', 'missed', 'drawn', 'repaid'].every((key) => isInt(value[key]) && (value[key] as number) >= 0) &&
    isInt(value.property) && isInt(value.score) && value.score >= 0 && value.score <= SCORE_MAX && (value.unpaid as number) <= (value.interest as number)
}
