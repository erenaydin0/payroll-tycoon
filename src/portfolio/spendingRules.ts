/**
 * Cash sinks (stage E5, MOBIL_GECIS.md 4.13): the rules and constants of benefits, certificates, the marketing
 * budget, documents and the opportunity card. Pure helpers only: capacity, costs, offers and fees call them, and
 * `spendingStatus` (spending.ts) shows the same numbers to the screens. Reputation investments are late-game items
 * (lateGame.ts, kind 'pr') and go through `BUY_LATE`.
 *
 * Amounts are first-year prices in kuruş; they are used through `priced` (people) or `revenueShare` (whole office).
 */
import { SIZE_BANDS, revenueShare, sizeOf, type SizeId } from '../economy'
import { priced } from '../inflation'
import { monthName } from '../calendar'
import { hasKeys, isInt, isPlainObject } from '../guards'
import type { Employee, OfficeLevel, Portfolio } from './model'

// ---------------------------------------------------------------- benefits (monthly, per person, team-wide)
export const BENEFIT_IDS = ['meal', 'health', 'shuttle'] as const
export type BenefitId = (typeof BENEFIT_IDS)[number]

export interface Benefit {
  label: string
  price: number // per employee and month, first-year price
  sb: number // each employee's monthly output at the full effect, before the payroll software (flat: a meal card does not scale with seniority)
  morale: number // morale points everyone gains at each month end
  retention: number // points off the chance that someone refused a raise walks away
  floor: OfficeLevel
}

export const BENEFITS: Record<BenefitId, Benefit> = {
  meal: { label: 'Yemek kartı', price: 600_000, sb: 16, morale: 1, retention: 0, floor: 2 },
  health: { label: 'Özel sağlık sigortası', price: 400_000, sb: 11, morale: 1, retention: 15, floor: 2 },
  shuttle: { label: 'Servis', price: 300_000, sb: 8, morale: 0, retention: 0, floor: 2 },
}
/** A benefit's output effect builds up as the team gets used to it: a sixth more every month, full from the sixth. */
export const BENEFIT_RAMP_MONTHS = 4

/** Benefits switched on now, with the month each started. */
export type Benefits = Partial<Record<BenefitId, number>>

/** Share (0..1) of a benefit's full effect in `month` when it was switched on in `since`. */
export function benefitRamp(since: number, month: number): number {
  return Math.max(0, Math.min(1, (month - since + 1) / BENEFIT_RAMP_MONTHS))
}

/** Extra sb every employee gets from the benefits running in `month` (before the software multiplier). */
export function benefitSb(benefits: Benefits | undefined, month: number): number {
  if (!benefits) return 0
  let sb = 0
  for (const id of BENEFIT_IDS) {
    const since = benefits[id]
    if (since !== undefined) sb += BENEFITS[id].sb * benefitRamp(since, month)
  }
  return sb
}

/** Morale everyone gains at a month end from the benefits billed that month. */
export const benefitMorale = (ids: readonly BenefitId[]): number => ids.reduce((sum, id) => sum + BENEFITS[id].morale, 0)
/** Points the benefits take off the chance that someone refused a raise leaves. */
export const benefitRetention = (benefits: Benefits | undefined): number =>
  BENEFIT_IDS.reduce((sum, id) => sum + (benefits?.[id] !== undefined ? BENEFITS[id].retention : 0), 0)

/** One person's monthly price of a benefit at a price level. */
export const benefitPrice = (id: BenefitId, index: number): number => priced(BENEFITS[id].price, index)

/**
 * The benefits a month bills: every one that ran in a worked week (`monthUse`) and every one switched on now (it runs
 * in the weeks still to come). At the close both are the same set; the forecast sees the switches made since.
 */
export function billedBenefits(pf: Pick<Portfolio, 'benefits' | 'monthUse'>): BenefitId[] {
  const used = new Set<BenefitId>(pf.monthUse?.benefits ?? [])
  return BENEFIT_IDS.filter((id) => used.has(id) || pf.benefits?.[id] !== undefined)
}

/** The team's monthly benefit bill: every billed benefit for every employee. */
export function benefitCost(ids: readonly BenefitId[], team: number, index: number): number {
  return ids.reduce((sum, id) => sum + benefitPrice(id, index) * team, 0)
}

// ---------------------------------------------------------------- certificates (one-off, per person)
export const CERT_IDS = ['sgk', 'payroll', 'kvkk'] as const
export type CertId = (typeof CERT_IDS)[number]

export interface Certificate {
  label: string
  price: number // per person, first-year price
  sb: number // that person's monthly output, for good, before the payroll software
  error: number // error-rate points removed from that person, for good
  floor: OfficeLevel
}

export const CERTIFICATES: Record<CertId, Certificate> = {
  sgk: { label: 'SGK mevzuatı sertifikası', price: 2_200_000, sb: 3, error: 2, floor: 2 },
  payroll: { label: 'Bordro uzmanlığı sertifikası', price: 4_500_000, sb: 7, error: 0, floor: 2 },
  kvkk: { label: 'KVKK sertifikası', price: 2_400_000, sb: 3, error: 1, floor: 3 },
}

export const certPrice = (id: CertId, index: number): number => priced(CERTIFICATES[id].price, index)
export const certSb = (person: Pick<Employee, 'certs'>): number =>
  (person.certs ?? []).reduce((sum, id) => sum + CERTIFICATES[id].sb, 0)
export const certError = (person: Pick<Employee, 'certs'>): number =>
  (person.certs ?? []).reduce((sum, id) => sum + CERTIFICATES[id].error, 0)

export function isValidCerts(value: unknown, level: number): value is CertId[] {
  return Array.isArray(value) && value.length > 0 && new Set(value).size === value.length &&
    value.every((id) => (CERT_IDS as readonly unknown[]).includes(id) && CERTIFICATES[id as CertId].floor <= level)
}

// ---------------------------------------------------------------- marketing budget (monthly, in steps)
export interface MarketingStep {
  label: string
  offers: number // extra offers every month (also above the floor's offer limit)
  share: number // monthly cost: basis points of the floor's typical monthly turnover
}

export const MARKETING_STEPS: readonly MarketingStep[] = [
  { label: 'Pazarlama yok', offers: 0, share: 0 },
  { label: 'Dijital reklam', offers: 1, share: 400 },
  { label: 'Dijital reklam ve iş ağı ilanı', offers: 2, share: 900 },
  { label: 'Dijital reklam, iş ağı ilanı ve sektör dergisi', offers: 3, share: 1_300 },
]
export const MAX_MARKETING = MARKETING_STEPS.length - 1
export const MARKETING_FLOOR: OfficeLevel = 2

export const marketingPrice = (step: number, level: OfficeLevel, index: number): number => revenueShare(level, MARKETING_STEPS[step].share, index)
export const marketingOffers = (pf: Pick<Portfolio, 'marketing'>): number => MARKETING_STEPS[pf.marketing ?? 0].offers

// ---------------------------------------------------------------- documents (one-off, valid for years)
export const DOC_IDS = ['kvkk', 'iso'] as const
export type DocId = (typeof DOC_IDS)[number]

export interface DocumentSpec {
  label: string
  share: number // price: basis points of the floor's typical monthly turnover
  months: number // how long it stays valid
  sizes: readonly SizeId[] // clients of these sizes ask for it
  floor: OfficeLevel
}

export const DOCUMENTS: Record<DocId, DocumentSpec> = {
  kvkk: { label: 'KVKK uyum denetimi', share: 10_000, months: 36, sizes: ['corporate', 'giant'], floor: 4 },
  iso: { label: 'ISO 27001 belgesi', share: 10_000, months: 36, sizes: ['giant'], floor: 5 },
}
/** A client that asks for a document the office lacks signs and pays this much less, per missing document. */
export const DOC_DISCOUNT_PERCENT = 5
/** A valid document can be renewed this many months before it runs out (the new term follows on). */
export const DOC_RENEW_MONTHS = 3

/** Documents held: the first and the last month each is valid in. A document bought in a month counts from the next. */
export interface DocTerm { from: number; until: number }
export type Documents = Partial<Record<DocId, DocTerm>>

export const docPrice = (id: DocId, level: OfficeLevel, index: number): number => revenueShare(level, DOCUMENTS[id].share, index)
export function docValid(docs: Documents | undefined, id: DocId, month: number): boolean {
  const term = docs?.[id]
  return term !== undefined && term.from <= month && month <= term.until
}

/** The term a purchase in `month` gives: from the next month, or following on from a term still running. */
export function nextDocTerm(docs: Documents | undefined, id: DocId, month: number): DocTerm {
  const term = docs?.[id]
  return term && term.until >= month ? { from: term.from, until: term.until + DOCUMENTS[id].months } : { from: month + 1, until: month + DOCUMENTS[id].months }
}

/** Whether the document can be bought now: not held, run out, or in its last DOC_RENEW_MONTHS. */
export const docRenewable = (docs: Documents | undefined, id: DocId, month: number): boolean => (docs?.[id]?.until ?? 0) - month < DOC_RENEW_MONTHS

/** The documents a client of this many payrolls asks for. */
export function docsRequired(payrolls: number): DocId[] {
  const size = sizeOf(payrolls)
  return DOC_IDS.filter((id) => DOCUMENTS[id].sizes.includes(size))
}

/** Percent off a client's fee in `month`: every document it asks for that the office does not hold. */
export function docDiscountPercent(docs: Documents | undefined, payrolls: number, month: number): number {
  return docsRequired(payrolls).filter((id) => !docValid(docs, id, month)).length * DOC_DISCOUNT_PERCENT
}

export const discounted = (fee: number, percent: number): number => percent > 0 ? Math.round(fee * (100 - percent) / 100) : fee

export function isValidDocuments(value: unknown, level: number, month: number): value is Documents {
  return isPlainObject(value) && Object.keys(value).length > 0 && hasKeys(value, [], DOC_IDS) &&
    Object.entries(value).every(([id, term]) => {
      const spec = DOCUMENTS[id as DocId]
      return isPlainObject(term) && hasKeys(term, ['from', 'until'], []) && isInt(term.from) && isInt(term.until) && spec.floor <= level &&
        term.from >= 2 && term.from <= month + 1 && term.until >= term.from + spec.months - 1 && term.until <= month + spec.months + DOC_RENEW_MONTHS &&
        (term.until - term.from + 1) % spec.months === 0
    })
}

/** "Mart 3. yıl": a game month in words. */
export const monthYearText = (month: number): string => `${monthName(month)} ${Math.ceil(month / 12)}. yıl`

// ---------------------------------------------------------------- opportunity card (every six months)
export const OPPORTUNITY = {
  every: 6, // months between cards
  floor: 2 as OfficeLevel,
  maxClients: 3,
  feeMonths: 5, // price: this many months of the bundle's fees
  maxLoadPercent: 85, // the bundle fits the team: load stays at or below this
}

/** Whether `month` is this office's opportunity month (one in every six, at a seeded offset). */
export const opportunityMonth = (seed: number, month: number): boolean => (month - 1) % OPPORTUNITY.every === seed % OPPORTUNITY.every

/** The size labels in words, for the offer note ("Kurumsal ve dev müşteriler"). */
export const docSizesText = (id: DocId): string => DOCUMENTS[id].sizes.map((size) => SIZE_BANDS[size].label.toLocaleLowerCase('tr')).join(' ve ')
