/**
 * What the credit screens say (stage C4c interface). Pure selectors over `creditStatus`: the rules and every number stay in
 * portfolio/creditRules.ts and portfolio/credit.ts; this file only works out what the status does not hand over (the
 * score bar, the loan form's bounds and its quote, the early-payoff quote, the building's financing choices, the
 * sale) and picks the words. Not imported by anything in the first-paint bundle.
 */
import { countText, tl } from '../format'
import type { BuildingOffer, CreditStatus, LoanRow, ProductRow } from '../portfolio/credit'
import {
  FLOATING_DISCOUNT, KOSGEB, LATE_SPREAD, PRODUCTS, RATE_FLOOR_MARGIN, SCORE_BANDS, SCORE_MAX, annuity, minLoan, monthlyInterest,
} from '../portfolio/creditRules'

const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

/** Yearly basis points as a percent: 3225 -> "%32,3". */
export const ratePercent = (basisPoints: number): string => `%${decimal.format(basisPoints / 100)}`

/** A band's effect on the rate in percent points: "+6 puan", "−3 puan". */
function bandRateText(rate: number): string {
  return `${rate > 0 ? '+' : '−'}${decimal.format(Math.abs(rate) / 100)} puan`
}

// ---------------------------------------------------------------- score
export interface ScoreSegment { id: string; label: string; from: number; to: number; percent: number; current: boolean }

export interface ScoreBar {
  segments: ScoreSegment[]
  marker: number // percent of the bar's width where the score sits
}

/** The 0..1.900 bar with its five bands (each as wide as its share of the scale) and the score's place on it. */
export function scoreBar(status: CreditStatus): ScoreBar {
  const segments = SCORE_BANDS.map((band, index) => {
    const end = SCORE_BANDS[index + 1]?.min ?? SCORE_MAX
    return { id: band.id, label: band.label, from: band.min, to: index + 1 < SCORE_BANDS.length ? end - 1 : SCORE_MAX, percent: (end - band.min) * 100 / SCORE_MAX, current: band.id === status.score.band.id }
  })
  return { segments, marker: Math.min(100, status.score.value * 100 / SCORE_MAX) }
}

/** What a band does: "Faiz +6 puan, limit %75". */
export function bandEffectText(id: string): string {
  const band = SCORE_BANDS.find((b) => b.id === id) ?? SCORE_BANDS[0]
  return `${band.rate === 0 ? 'Baz faiz' : `Faiz ${bandRateText(band.rate)}`}, limit %${band.limit}`
}

/** The next band and what it gives, or the plain statement that there is none. */
export function nextBandText(status: CreditStatus): string {
  const { next, value } = status.score
  if (!next) return 'En yüksek banttasın: faiz en düşük, limit en yüksek.'
  const band = SCORE_BANDS.find((b) => b.min === next.min)!
  return `${next.label} bandı için ${countText(next.min - value)} puan kaldı (${bandEffectText(band.id).toLocaleLowerCase('tr')}).`
}

/** "+6" / "−10": the signed points of a reason. */
export const pointsText = (points: number): string => `${points >= 0 ? '+' : '−'}${Math.abs(points)}`

export const SHOWN_REASONS = 3

// ---------------------------------------------------------------- overdraft
export interface OverdraftView {
  used: number
  limit: number
  usedPercent: number
  lateRate: number // yearly basis points beyond the limit, or on any deficit with the overdraft off
  nextInterest: number // what the deficit now costs at the next close: the part inside the limit at the overdraft rate, the rest at the late rate
  offText: string | null
}

export function overdraftView(status: CreditStatus): OverdraftView {
  const { overdraft } = status
  const lateRate = overdraft.rate + LATE_SPREAD
  const inside = Math.min(overdraft.used, overdraft.limit)
  return {
    used: overdraft.used, limit: overdraft.limit, usedPercent: Math.min(100, overdraft.usedPercent), lateRate,
    nextInterest: monthlyInterest(inside, overdraft.rate) + monthlyInterest(overdraft.used - inside, lateRate),
    offText: overdraft.on ? null : `Kapalıyken ay eksi kasayla açılırsa açığın tamamı yıllık ${ratePercent(lateRate)} gecikme faiziyle işler; kasası yetmeyen taksit ödenmez ve kredi notu düşer.`,
  }
}

export const KMH_OFF_TEXT = 'Kapalı: ay eksiyle açılırsa açığın tamamı gecikme faiziyle işler; kasası yetmeyen taksit ödenmez ve kredi notu düşer.'
export const KMH_ON_TEXT = 'Kasa eksiye düşünce limit içindeki açık yalnızca esnek hesap faiziyle işler; taksit de bu limitten karşılanır.'
export const REPAY_ON_TEXT = (months: number) => `Kasa ${months} aylık giderin üstüne çıkınca en pahalı kredinin bir kısmını kendiliğinden kapatır; KOSGEB'e dokunmaz.`
export const REPAY_OFF_TEXT = 'Kapalıyken krediler yalnızca taksitle biter; kasa ne kadar şişerse şişsin faiz işlemeye devam eder.'

// ---------------------------------------------------------------- products and the loan form
export interface LoanBounds { min: number; max: number; step: number }

/** A step of 1, 2 or 5 times a power of ten, at least 100 TL, giving about twenty steps over the range. */
function niceStep(max: number): number {
  const raw = Math.max(max / 20, 10_000)
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((k) => k * power).find((candidate) => candidate >= raw) ?? raw
  return Math.round(step)
}

/** The smallest, the largest and the stepper's step of a loan; null when the product cannot lend now. */
export function loanBounds(row: ProductRow, seed: number, month: number): LoanBounds | null {
  if (!row.available || row.limit <= 0) return null
  const min = Math.min(row.limit, minLoan(seed, month))
  return { min, max: row.limit, step: niceStep(row.limit) }
}

/** One stepper press: to the next (or previous) multiple of the step, held inside the bounds. */
export function stepAmount(bounds: LoanBounds, amount: number, direction: 1 | -1): number {
  const next = direction > 0 ? (Math.floor(amount / bounds.step) + 1) * bounds.step : (Math.ceil(amount / bounds.step) - 1) * bounds.step
  return Math.max(bounds.min, Math.min(bounds.max, next))
}

export const clampAmount = (bounds: LoanBounds, amount: number): number => Math.max(bounds.min, Math.min(bounds.max, Math.round(amount)))

/** The interest still to pay on `balance` over `months` instalments of `instalment` at a yearly rate (same walk as the status' `interestLeft`). */
export function scheduleInterest(balance: number, rate: number, months: number, instalment: number): number {
  let left = balance
  let total = 0
  for (let i = 0; i < months && left > 0; i += 1) {
    const interest = monthlyInterest(left, rate)
    total += interest
    left -= Math.min(left, instalment - interest)
  }
  return total
}

export interface LoanQuote {
  months: number // instalments
  grace: number // months with nothing to pay first
  instalment: number
  interest: number // all the interest over the term
  total: number // principal plus interest
  text: string // "aylık taksit X, toplam faiz Y"
}

/** The instalment and the interest of borrowing `amount` for `months` (KOSGEB: its fixed term after a grace). */
export function loanQuote(row: Pick<ProductRow, 'id' | 'rate'>, amount: number, months: number): LoanQuote {
  const kosgeb = row.id === 'kosgeb'
  const paying = kosgeb ? KOSGEB.months : months
  const instalment = annuity(amount, row.rate, paying)
  const interest = scheduleInterest(amount, row.rate, paying, instalment)
  return {
    months: paying, grace: kosgeb ? KOSGEB.grace : 0, instalment, interest, total: amount + interest,
    text: `aylık taksit ${tl(instalment)}, toplam faiz ${tl(interest)}`,
  }
}

/** The terms a product offers (KOSGEB has one). */
export const termsOf = (row: ProductRow): number[] => row.terms.map((t) => t.months)

export const termText = (row: Pick<ProductRow, 'id'>, months: number): string => row.id === 'kosgeb' ? `${KOSGEB.grace} ay ödemesiz + ${KOSGEB.months} ay` : `${months} ay`

/** The small line under a product row: what the whole limit costs a month at each term. */
export function productTermsText(row: ProductRow): string {
  return row.id === 'kosgeb'
    ? `${KOSGEB.grace} ay ödemesiz, sonra ${KOSGEB.months} ay ${tl(row.terms[0]?.instalment ?? 0)} (faizsiz)`
    : row.terms.map((t) => `${t.months} ay: ${tl(t.instalment)}`).join(' · ')
}

export const productRateText = (row: ProductRow): string => row.id === 'kosgeb' ? 'Faizsiz' : `Yıllık ${ratePercent(row.rate)}`

/** Shown where a rate sits on the bank's floor: a better score or Köksal Bey does not lower it any further. */
export const RATE_FLOOR_TEXT = `Banka, politika faizinin ${RATE_FLOOR_MARGIN / 100} puan üstünden ucuza kredi vermiyor: not ve Köksal Bey indirimi burada durur.`
/** The floating-rate help in the building sheet (true on the floor too: floating is always the fixed rate less the discount). */
export const FLOATING_HELP_TEXT = `Değişken faiz sabitten ${FLOATING_DISCOUNT / 100} puan düşük başlar; her Ocak politika faizine göre yeniden hesaplanır, taksit değişir.`

/** The KOSGEB application's odds (the date of the next chance is the row's `why` while it cannot be asked). */
export function kosgebLine(row: ProductRow): string | null {
  return row.id === 'kosgeb' && row.chance !== undefined ? `Onay şansı %${row.chance}: itibarın yükseldikçe artar.` : null
}

// ---------------------------------------------------------------- open loans
export interface PayoffQuote {
  pays: number // what leaves the cash
  balance: number // left after it
  instalment: number // the new instalment (term kept)
  saved: number // interest not paid any more
  closes: boolean
}

/** A full or partial early payment: masrafsız; a partial one keeps the term and lowers the instalment. */
export function payoffQuote(loan: LoanRow, amount: number): PayoffQuote {
  const pays = Math.max(0, Math.min(loan.balance, Math.round(amount)))
  const balance = loan.balance - pays
  if (balance === 0) return { pays, balance, instalment: 0, saved: loan.interestLeft, closes: true }
  const instalment = annuity(balance, loan.rate, loan.months)
  return { pays, balance, instalment, saved: Math.max(0, loan.interestLeft - scheduleInterest(balance, loan.rate, loan.months, instalment)), closes: false }
}

/** The bounds of a partial payment: from 5 % of the balance (at least 1 TL) up to the balance less a small remainder. */
export function partialBounds(loan: LoanRow): LoanBounds {
  const step = Math.max(10_000, niceStep(loan.balance))
  return { min: Math.min(loan.balance, step), max: loan.balance, step }
}

export function loanStateText(loan: LoanRow): string {
  const parts = [`${countText(loan.months)} taksit kaldı`]
  if (loan.grace > 0) parts.unshift(`${countText(loan.grace)} ay ödemesiz`)
  return parts.join(' · ')
}

export function loanNextText(loan: LoanRow): string {
  return loan.next > 0 ? `Gelecek kapanışta ödenecek: ${tl(loan.next)}` : 'Gelecek kapanışta ödeme yok'
}

// ---------------------------------------------------------------- building
export type Financing = 'loan' | 'cash'

export interface BuildingQuote {
  financing: Financing
  cashNow: number // what leaves the cash today
  down: number // the share of the price paid in cash
  fee: number
  loan: number
  rate: number // yearly basis points (0 without a loan)
  months: number
  instalment: number
  interest: number // total interest over the loan
  affordable: boolean
  note: string | null // why it cannot be done now
}

export const BUILDING_LOAN_MONTHS = PRODUCTS.invest.terms[0]

/** What buying with the loan (fixed or floating) or with cash takes today and then every month. */
export function buildingQuote(offer: BuildingOffer, financing: Financing, floating: boolean, cash: number): BuildingQuote {
  const loan = financing === 'loan'
  const rate = loan ? (floating ? offer.floatingRate : offer.rate) : 0
  const principal = loan ? offer.loan : 0
  const instalment = loan ? annuity(principal, rate, BUILDING_LOAN_MONTHS) : 0
  const cashNow = (loan ? offer.downPayment : offer.value) + offer.fee
  const affordable = cash >= cashNow
  return {
    financing, cashNow, down: loan ? offer.downPayment : offer.value, fee: offer.fee, loan: principal, rate, months: loan ? BUILDING_LOAN_MONTHS : 0, instalment,
    interest: loan ? scheduleInterest(principal, rate, BUILDING_LOAN_MONTHS, instalment) : 0,
    affordable, note: affordable ? null : `Kasada ${tl(cashNow)} olmalı; şimdi ${tl(Math.max(0, cash))} var.`,
  }
}

/** The payback line: how many months of saved rent (less the upkeep) pay for the price and the deed fee. */
export function paybackText(offer: BuildingOffer): string {
  if (offer.payback === null) return 'Kira tasarrufu bakım giderini karşılamıyor: geri dönüş yok.'
  const years = decimal.format(offer.payback / 12)
  return `${countText(offer.payback)} ayda kendini öder (~${years} yıl)`
}

/** Rent against upkeep, month by month. */
export function rentVersusUpkeep(offer: BuildingOffer): { rent: number; upkeep: number; saving: number } {
  return { rent: offer.rent, upkeep: offer.upkeep, saving: offer.rent - offer.upkeep }
}

export interface SaleView {
  value: number // the building's value this year
  cost: number // the sale cost (deed and brokerage, 4 %)
  proceeds: number // value less the cost
  loanPaid: number // the investment loan paid from the proceeds
  cashIn: number // what reaches the cash
}

/** What selling the owned building does: the cost, the investment loan it closes and the cash left. */
export function saleView(offer: BuildingOffer, loans: readonly LoanRow[]): SaleView {
  const owed = loans.filter((loan) => loan.product === 'invest').reduce((sum, loan) => sum + loan.balance, 0)
  const loanPaid = Math.min(owed, offer.saleValue)
  return { value: offer.value, cost: offer.value - offer.saleValue, proceeds: offer.saleValue, loanPaid, cashIn: offer.saleValue - loanPaid }
}

export const MOVE_UP_NOTE = 'Üst kata taşındığında bina kendiliğinden satılır.'

/** The feedback codes of the credit actions: their message stays on the panel. */
export const CREDIT_CODES = [
  'LOAN_TAKEN', 'LOAN_REPAID', 'BUILDING_BOUGHT', 'BUILDING_SOLD', 'KOSGEB_DECLINED', 'KOSGEB_OPEN', 'KOSGEB_WAIT', 'OVER_LIMIT', 'BAD_AMOUNT', 'BAD_TERM',
  'BAD_FINANCING', 'SCORE_TOO_LOW', 'RESTRUCTURING', 'INSUFFICIENT_CASH', 'NO_BUILDING', 'BUILDING_OWNED', 'UNKNOWN_LOAN', 'LEVEL_REQUIRED', 'LEVEL_TOO_HIGH',
] as const
