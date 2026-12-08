/**
 * `spendingStatus`: everything the spending screens show about the E5 cash sinks, in one call and with the numbers
 * the reducer and the close use (MOBIL_GECIS.md 4.13). The screens derive nothing from the constants: every price,
 * effect, reason and payback is a field here.
 *
 * Payback estimates (months until the item has earned its cost back), by the same rules as the close:
 * - output (benefits, certificates): the extra capacity is worth the list fee per sb (SB_FEE at this year's prices),
 *   as if it is sold; a benefit's effect builds up over BENEFIT_RAMP_MONTHS while its bill runs from the first month;
 * - offers (marketing, reputation investments): every extra offer becomes a client in OFFER_TAKE_PERCENT of cases and
 *   earns the floor's reference margin on an average offer's fee for every month after it signs;
 * - documents: the fee discount the clients that ask for the document no longer get.
 * Morale, retention, error and loyalty effects are not counted: the estimates are on the safe side.
 */
import { SB_FEE } from '../economy'
import { priceIndex, priced } from '../inflation'
import { LATE_ITEMS, fairBonus, monthsUntil, offerMonthsOf, type LateItem } from '../lateGame'
import { latePrice } from '../prices'
import { capacityOf, employeeCapacity } from './capacity'
import { catalogEntry, clientFee, feeFor } from './catalog'
import { type Employee, type OfficeLevel, type Portfolio } from './model'
import {
  BENEFITS, BENEFIT_IDS, BENEFIT_RAMP_MONTHS, CERTIFICATES, CERT_IDS, DOCUMENTS, DOC_DISCOUNT_PERCENT, DOC_IDS, DOC_RENEW_MONTHS, MARKETING_FLOOR,
  MARKETING_STEPS, OPPORTUNITY, benefitPrice, benefitRamp, certPrice, discounted, docDiscountPercent, docPrice, docRenewable,
  docSizesText, docValid, docsRequired, marketingPrice, monthYearText, opportunityMonth, type BenefitId, type CertId, type DocId,
} from './spendingRules'

export type SpendingCategory = 'benefit' | 'certificate' | 'marketing' | 'reputation' | 'document'

export const SPENDING_CATEGORY_LABELS: Record<SpendingCategory, string> = {
  benefit: 'Yan haklar',
  certificate: 'Sertifikalar',
  marketing: 'Pazarlama bütçesi',
  reputation: 'İtibar yatırımları',
  document: 'Belgeler',
}
/** Report and forecast line labels of the recurring spending. */
export const SPENDING_LINE_LABELS = { benefits: 'Yan haklar', marketing: 'Pazarlama bütçesi' } as const

/** Share (percent) of extra offers the payback estimate assumes turn into clients. */
export const OFFER_TAKE_PERCENT = 50
/** Reference operating margin of a full floor (EKONOMI_PLANI.md 4.9): what a new client leaves after its costs. */
export const REFERENCE_MARGIN_PERCENT: Record<OfficeLevel, number> = { 1: 44, 2: 25, 3: 24, 4: 13, 5: 37 }
/** Estimates longer than this read as "does not pay back" (null). */
const PAYBACK_HORIZON = 60

export interface SpendingEffect {
  kind: 'capacity' | 'morale' | 'retention' | 'error' | 'offers' | 'reputation' | 'loyalty' | 'discount'
  value: number // sb per person for capacity; percent for discount and retention; points for morale, error, reputation, loyalty; count for offers
  text: string // the effect in plain words ("Herkese %8 kapasite (altı ayda tam)")
}

export interface SpendingRow {
  id: string // benefit, late item, document id or 'marketing'
  category: SpendingCategory
  label: string
  floor: OfficeLevel
  unlocked: boolean
  price: number // kuruş paid now for a one-off (0 for recurring items)
  monthly: number // kuruş a month at the current team and floor (0 for one-off items)
  unitPrice: number // a benefit per person and month; otherwise equal to price or monthly
  active: boolean // a benefit or the marketing budget running, a document valid, a reputation investment's offer months running
  available: boolean // the action would go through now (unlocked, not owned or cooling down, affordable when the cash is given)
  reason: string | null // why it is not available, in words
  effects: SpendingEffect[]
  since: number | null // benefits: the month it started
  rampPercent: number | null // benefits: share of the full output effect this month
  cooldownUntil: number | null // first month it can be bought again (reputation investments, documents before their renewal window)
  validUntil: number | null // documents: last valid month; reputation investments: last month of extra offers
  payback: number | null // estimated months to earn the cost back; null when it earns nothing measurable here
}

export interface CertificateCell {
  employeeId: string
  name: string
  cert: CertId
  label: string
  owned: boolean
  price: number
  sb: number // extra monthly output, before the payroll software
  error: number
  available: boolean
  reason: string | null
  payback: number | null
}

export interface MarketingStepView { step: number; label: string; offers: number; monthly: number; current: boolean; payback: number | null }

export interface DocumentNeed {
  doc: DocId
  clients: number // current clients that ask for it
  monthlyLoss: number // kuruş of fees those clients do not pay this month for its lack
}

export interface SpendingStatus {
  month: number
  monthly: number // benefits and the marketing budget, a month, at the current team
  rows: SpendingRow[]
  certificates: CertificateCell[] // one per employee and certificate
  marketing: MarketingStepView[]
  documents: DocumentNeed[]
  opportunity: { floor: OfficeLevel; unlocked: boolean; nextMonth: number; maxClients: number; feeMonths: number }
}

type SpendingPortfolio = Portfolio

const cache = new WeakMap<object, { month: number; cash: number | undefined; status: SpendingStatus }>()

const rounded = (months: number | null): number | null => months === null || !Number.isFinite(months) || months > PAYBACK_HORIZON ? null : Math.round(Math.max(1, months) * 10) / 10

/** Months until a recurring cost `cost` is earned back by a gain `gain` that builds up over BENEFIT_RAMP_MONTHS. */
export function rampPayback(gain: number, cost: number): number | null {
  if (cost <= 0) return null
  let total = 0
  for (let month = 1; month <= PAYBACK_HORIZON; month += 1) {
    total += gain * Math.min(1, month / BENEFIT_RAMP_MONTHS) - cost
    if (total >= 0) return month
  }
  return null
}

/** Months until `clients` new clients (one a month, from the month after) each earning `value` a month repay `cost`. */
export function clientPayback(cost: number, clients: number, value: number, monthly = 0): number | null {
  if (value <= 0 || clients <= 0) return null
  let total = -cost
  for (let month = 1; month <= PAYBACK_HORIZON; month += 1) {
    total += Math.min(month - 1, clients) * value - monthly
    if (total >= 0) return month
  }
  return null
}

/** Monthly margin of the average client an extra offer brings, counted at OFFER_TAKE_PERCENT. */
function offerValue(pf: SpendingPortfolio, index: number): number {
  const fees = pf.offerIds.flatMap((id) => { const entry = catalogEntry(id); return entry ? [feeFor(entry, entry.payrolls, 0, index)] : [] })
  const pool = fees.length > 0 ? fees : pf.clients.map((c) => clientFee(c))
  if (pool.length === 0) return 0
  const average = pool.reduce((sum, fee) => sum + fee, 0) / pool.length
  return average * REFERENCE_MARGIN_PERCENT[pf.level] / 100 * OFFER_TAKE_PERCENT / 100
}

export function spendingStatus(pf: SpendingPortfolio, month: number, cash?: number): SpendingStatus {
  const hit = cache.get(pf)
  if (hit && hit.month === month && hit.cash === cash) return hit.status
  const status = build(pf, month, cash)
  cache.set(pf, { month, cash, status })
  return status
}

function build(pf: SpendingPortfolio, month: number, cash: number | undefined): SpendingStatus {
  const index = priceIndex(pf.seed, month)
  const sbValue = priced(SB_FEE, index)
  const team = pf.employees.length
  const afford = (amount: number) => cash === undefined || cash >= amount
  const lacking = (amount: number) => `Kasada ${Math.round(amount / 100).toLocaleString('tr-TR')} TL yok.`
  const rows: SpendingRow[] = []
  const value = offerValue(pf, index)

  for (const id of BENEFIT_IDS) {
    const spec = BENEFITS[id]
    const unlocked = pf.level >= spec.floor
    const since = pf.benefits?.[id] ?? null
    const unitPrice = benefitPrice(id, index)
    const monthly = unitPrice * team
    // Full effect: the same office with the benefit running for the whole ramp, against the office without it.
    const without = { ...pf.benefits }
    delete without[id]
    const base = capacityOf({ ...pf, benefits: without })
    const full = capacityOf({ ...pf, benefits: { ...without, [id]: month - BENEFIT_RAMP_MONTHS } })
    const gain = (full - base) * sbValue
    const reason = !unlocked ? `${spec.floor}. seviye ofiste açılır.` : team === 0 ? 'Önce ekibini kur.' : null
    rows.push({
      id, category: 'benefit', label: spec.label, floor: spec.floor, unlocked, price: 0, monthly, unitPrice,
      active: since !== null, available: reason === null, reason, since,
      rampPercent: since !== null ? Math.round(benefitRamp(since, month) * 100) : null,
      cooldownUntil: null, validUntil: null,
      effects: benefitEffects(id),
      payback: team > 0 ? rounded(rampPayback(gain, monthly)) : null,
    })
  }

  const step = pf.marketing ?? 0
  const marketing: MarketingStepView[] = MARKETING_STEPS.map((spec, i) => {
    const monthly = marketingPrice(i, pf.level, index)
    return { step: i, label: spec.label, offers: spec.offers, monthly, current: i === step, payback: i === 0 ? null : rounded(marketingPayback(monthly, spec.offers, value)) }
  })
  {
    const unlocked = pf.level >= MARKETING_FLOOR
    const monthly = marketing[step].monthly
    rows.push({
      id: 'marketing', category: 'marketing', label: SPENDING_CATEGORY_LABELS.marketing, floor: MARKETING_FLOOR, unlocked,
      price: 0, monthly, unitPrice: monthly, active: step > 0, available: unlocked, reason: unlocked ? null : `${MARKETING_FLOOR}. seviye ofiste açılır.`,
      effects: [{ kind: 'offers', value: MARKETING_STEPS[step].offers, text: step > 0 ? `Her ay ${MARKETING_STEPS[step].offers} teklif daha, teklif sınırının üstünde de` : 'Ek teklif yok' }],
      since: null, rampPercent: null, cooldownUntil: null, validUntil: null, payback: marketing[step].payback,
    })
  }

  for (const item of LATE_ITEMS.filter((late) => late.kind === 'pr')) rows.push(prRow(pf, item, month, value, afford, lacking))

  const documents: DocumentNeed[] = []
  for (const id of DOC_IDS) {
    const spec = DOCUMENTS[id]
    const unlocked = pf.level >= spec.floor
    const price = docPrice(id, pf.level, index)
    const asking = pf.clients.filter((c) => docsRequired(c.payrolls).includes(id))
    const monthlyLoss = asking.reduce((sum, c) => sum + clientFee(c) * DOC_DISCOUNT_PERCENT / 100, 0)
    documents.push({ doc: id, clients: asking.length, monthlyLoss: Math.round(monthlyLoss) })
    const term = pf.documents?.[id]
    const renewable = docRenewable(pf.documents, id, month)
    const reason = !unlocked ? `${spec.floor}. seviye ofiste açılır.` : !renewable ? `${monthYearText(term!.until)} sonuna kadar geçerli; son ${DOC_RENEW_MONTHS} ayında yenilenir.` : !afford(price) ? lacking(price) : null
    rows.push({
      id, category: 'document', label: spec.label, floor: spec.floor, unlocked, price, monthly: 0, unitPrice: price,
      active: docValid(pf.documents, id, month), available: reason === null, reason,
      effects: [{ kind: 'discount', value: DOC_DISCOUNT_PERCENT, text: `${docSizesText(id)} müşteriler tam ücret öder (belgesiz %${DOC_DISCOUNT_PERCENT} indirimle imzalar). ${spec.months / 12} yıl geçerli.` }],
      since: null, rampPercent: null,
      cooldownUntil: renewable ? null : term!.until - DOC_RENEW_MONTHS + 1,
      validUntil: term?.until ?? null,
      payback: monthlyLoss > 0 ? rounded(price / monthlyLoss) : null,
    })
  }

  const certificates: CertificateCell[] = []
  for (const employee of pf.employees) {
    for (const cert of CERT_IDS) {
      const spec = CERTIFICATES[cert]
      const owned = employee.certs?.includes(cert) ?? false
      const price = certPrice(cert, index)
      const withCert: Employee = { ...employee, certs: [...(employee.certs ?? []), cert] }
      const gain = owned ? 0 : (employeeCapacity(pf, withCert) - employeeCapacity(pf, employee)) * sbValue
      const reason = pf.level < spec.floor ? `${spec.floor}. seviye ofiste açılır.` : owned ? 'Zaten aldı.' : !afford(price) ? lacking(price) : null
      certificates.push({ employeeId: employee.id, name: employee.name, cert, label: spec.label, owned, price, sb: spec.sb, error: spec.error, available: reason === null, reason, payback: gain > 0 ? rounded(price / gain) : null })
    }
  }

  let next = month
  while (!opportunityMonth(pf.seed, next)) next += 1
  return {
    month,
    monthly: rows.filter((row) => row.active).reduce((sum, row) => sum + row.monthly, 0),
    rows, certificates, marketing, documents,
    opportunity: { floor: OPPORTUNITY.floor, unlocked: pf.level >= OPPORTUNITY.floor, nextMonth: next, maxClients: OPPORTUNITY.maxClients, feeMonths: OPPORTUNITY.feeMonths },
  }
}

function benefitEffects(id: BenefitId): SpendingEffect[] {
  const spec = BENEFITS[id]
  const out: SpendingEffect[] = [{ kind: 'capacity', value: spec.sb, text: `Herkese kişi başı +${spec.sb} sb kapasite (${BENEFIT_RAMP_MONTHS} ayda tam oturur, bordro programıyla katlanır)` }]
  if (spec.morale > 0) out.push({ kind: 'morale', value: spec.morale, text: `Her ay sonu herkese +${spec.morale} moral` })
  if (spec.retention > 0) out.push({ kind: 'retention', value: spec.retention, text: `Zammı reddedilen kişinin ayrılma ihtimali %${spec.retention} puan düşer` })
  return out
}

function marketingPayback(monthly: number, offers: number, value: number): number | null {
  // Every month brings `offers` more; the clients they bring keep earning, so the gain grows month by month.
  if (value <= 0 || offers <= 0) return null
  let total = 0
  for (let month = 1; month <= PAYBACK_HORIZON; month += 1) {
    total += (month - 1) * offers * value - monthly
    if (total >= 0) return month
  }
  return null
}

function prRow(pf: SpendingPortfolio, item: LateItem, month: number, value: number, afford: (amount: number) => boolean, lacking: (amount: number) => string): SpendingRow {
  const unlocked = pf.level >= item.level
  const price = latePrice(pf, month, item)
  const wait = monthsUntil(pf.late, item, month)
  const last = pf.late.last[item.id]
  const offerMonths = offerMonthsOf(item)
  const reason = !unlocked ? `${item.level}. seviye ofiste açılır.` : wait > 0 ? `${wait} ay sonra yeniden yapılabilir.` : !afford(price) ? lacking(price) : null
  const effects: SpendingEffect[] = []
  if (item.reputation) effects.push({ kind: 'reputation', value: item.reputation, text: `İtibar +${item.reputation}` })
  if (offerMonths > 0) effects.push({ kind: 'offers', value: offerMonths, text: `${offerMonths} ay boyunca her ay bir teklif daha` })
  if (item.morale) effects.push({ kind: 'morale', value: item.morale, text: `Herkese +${item.morale} moral` })
  if (item.loyalty) effects.push({ kind: 'loyalty', value: item.loyalty, text: `Müşteri memnuniyeti +${item.loyalty}` })
  return {
    id: item.id, category: 'reputation', label: item.label, floor: item.level as OfficeLevel, unlocked, price, monthly: 0, unitPrice: price,
    active: last !== undefined && month > last && month - last <= offerMonths, available: reason === null, reason, effects,
    since: null, rampPercent: null,
    cooldownUntil: wait > 0 ? month + wait : null,
    validUntil: last !== undefined && month - last <= offerMonths ? last + offerMonths : null,
    payback: rounded(clientPayback(price, offerMonths, value)),
  }
}

export interface OfferDocTerms {
  required: DocId[]
  missing: DocId[]
  discountPercent: number
  fullFee: number
  fee: number // what the client pays a month while the documents are missing
  text: string | null // the note on the offer card, null when nothing is missing
}

/** What an offer's client asks for and what signing without it costs ("KVKK uyum denetimi olmadan %10 indirimle"). */
export function offerDocTerms(pf: Pick<Portfolio, 'documents' | 'seed'>, offerId: string, month: number): OfferDocTerms | null {
  const entry = catalogEntry(offerId)
  if (!entry) return null
  const required = docsRequired(entry.payrolls)
  const missing = required.filter((id) => !docValid(pf.documents, id, month))
  const discountPercent = docDiscountPercent(pf.documents, entry.payrolls, month)
  const fullFee = feeFor(entry, entry.payrolls, 0, priceIndex(pf.seed, month))
  return {
    required, missing, discountPercent, fullFee, fee: discounted(fullFee, discountPercent),
    text: missing.length === 0 ? null : `${missing.map((id) => DOCUMENTS[id].label).join(' ve ')} istiyor. Belgesiz %${discountPercent} indirimle imzalar; belge alınınca ertesi aydan tam ücret öder.`,
  }
}

/** The extra offers running this month from the marketing budget and reputation investments (for the offer list). */
export const extraOffers = (pf: Pick<Portfolio, 'late' | 'marketing'>, month: number): number => fairBonus(pf.late, month) + MARKETING_STEPS[pf.marketing ?? 0].offers
