/**
 * The one selector the credit screens read (E4): `creditStatus(portfolio, month, cash, overdraft)` gives the score and
 * its band with the reasons, the overdraft, every product (available, limit, rate, terms, instalments, why not),
 * the open loans with their next instalment and payoff, the central bank's rate and the building offer. The rules
 * are in creditRules.ts; this file only reads them.
 */
import { policyRate } from '../bank'
import { priceIndex, yearOf } from '../inflation'
import { officeCosts } from './costs'
import {
  BUILDING_FEE_PERCENT, DOWN_PAYMENT_PERCENT, KOSGEB, PRODUCTS, SCORE, SCORE_BANDS, SCORE_START, annuity, buildingFee, buildingSale,
  buildingUpkeep, buildingValue, creditOf, downPayment, isBuildingFloor, kmhLimit, kobiLimit, kosgebAmount, kosgebChance, kosgebNext, loanDebt, loanDue,
  monthlyInterest, ownedBuilding, productRate, productRateQuote, rateNews, scoreBand, scoreChange, type Loan, type LoanProduct, type ScoreReason,
} from './creditRules'
import type { Portfolio } from './model'
import { monthYearText } from './spendingRules'

export interface ProductRow {
  id: LoanProduct
  label: string
  purpose: string
  floor: number
  available: boolean
  code: string | null // the rejection code an attempt would get now
  why: string | null // in Turkish, when not available
  limit: number // the most it can lend now (kuruş)
  rate: number // yearly, basis points (KOSGEB 0)
  floorBound: boolean // the bank's floor (policy + RATE_FLOOR_MARGIN) sets the rate: band and Köksal Bey lower it no further
  terms: { months: number; instalment: number }[] // the instalment for the whole limit at each term
  chance?: number // KOSGEB: approval chance in percent
  nextApplication?: number // KOSGEB: the first month a new application is accepted
}

export interface LoanRow {
  id: string
  product: LoanProduct
  label: string
  taken: number
  amount: number
  balance: number
  rate: number // yearly basis points in force
  floating: boolean
  months: number // instalments left
  grace: number // months left with nothing to pay
  instalment: number
  next: number // what the next close takes
  nextInterest: number
  missed: number
  payoff: number // what paying it off today costs (no early-repayment fee)
  interestLeft: number // interest still to pay if kept to the end at today's rate
  endsMonth: number // the month of its last instalment
}

export interface BuildingOffer {
  level: 4 | 5
  owned: boolean
  since: number | null
  value: number // the building's price this year
  downPayment: number
  fee: number
  loan: number
  rate: number // fixed investment loan, yearly basis points
  floatingRate: number
  floorBound: boolean // the investment rate sits on the bank's floor
  instalment: number // of the fixed loan
  rent: number // the rent it replaces each month
  upkeep: number
  payback: number | null // months until the saved rent (less upkeep) has paid the price and the fee, at this year's prices
  saleValue: number
  available: boolean
  code: string | null
  why: string | null
}

export interface CreditStatus {
  month: number
  score: { value: number; band: { id: string; label: string; min: number; max: number }; next: { label: string; min: number } | null; reasons: ScoreReason[] }
  overdraft: { on: boolean; limit: number; used: number; usedPercent: number; rate: number; interestNext: number }
  products: ProductRow[]
  loans: LoanRow[]
  debt: number // every loan owed
  instalments: number // what the next close takes for all loans
  policy: { rate: number; previous: number; news: string | null }
  building: BuildingOffer | null
}

type StatusPortfolio = Pick<Portfolio, 'credit' | 'koksal' | 'seed' | 'history' | 'level' | 'reputation' | 'restructuring'>

/** Reasons the latest close moved the score, and a restructuring after it. */
function latestReasons(pf: StatusPortfolio): ScoreReason[] {
  const reports = pf.history.filter((report) => report.credit)
  const last = reports.at(-1)
  if (!last?.credit) return []
  const before = reports.at(-2)?.credit?.score ?? SCORE_START
  const { reasons } = scoreChange(before, { paid: last.credit.paid, missed: last.credit.missed, endingCash: last.endingCash, limit: last.credit.limit })
  return pf.restructuring?.month === last.month ? [...reasons, { text: 'Şirket yeniden yapılandırıldı', points: SCORE.restructure }] : reasons
}

function loanRow(loan: Loan, seed: number, month: number): LoanRow {
  const due = loanDue(loan, seed, month)
  // Interest left at today's rate: walk the schedule.
  let balance = loan.balance
  let interestLeft = 0
  for (let i = 0; i < loan.months && balance > 0; i += 1) {
    const interest = monthlyInterest(balance, due.rate)
    interestLeft += interest
    balance -= Math.min(balance, due.instalment - interest)
  }
  return {
    id: loan.id, product: loan.product, label: PRODUCTS[loan.product].label, taken: loan.taken, amount: loan.amount, balance: loan.balance,
    rate: due.rate, floating: loan.spread !== undefined, months: loan.months, grace: loan.grace, instalment: due.instalment, next: due.due,
    nextInterest: due.interest, missed: loan.missed ?? 0, payoff: loan.balance, interestLeft, endsMonth: month + loan.grace + loan.months - 1,
  }
}

export function creditStatus(pf: StatusPortfolio, month: number, cash: number, overdraft = true): CreditStatus {
  const credit = creditOf(pf)
  const band = scoreBand(credit.score)
  const bandIndex = SCORE_BANDS.findIndex((b) => b.id === band.id)
  const upper = SCORE_BANDS[bandIndex + 1]
  const restructured = (pf.restructuring?.debt ?? 0) > 0

  const limit = overdraft ? kmhLimit(pf) : 0
  const used = Math.max(0, -cash)
  const kmhRate = productRate(pf, month, 'kmh')

  const gate = (id: LoanProduct): { code: string; why: string } | null => {
    const spec = PRODUCTS[id]
    if (restructured) return { code: 'RESTRUCTURING', why: 'Yeniden yapılandırma borcu bitmeden yeni kredi verilmez.' }
    if (pf.level < spec.floor) return { code: 'LEVEL_REQUIRED', why: `${spec.floor}. kattan itibaren verilir.` }
    if (pf.level > spec.maxFloor) return { code: 'LEVEL_TOO_HIGH', why: `Yalnızca küçük işletmelere verilir (${spec.floor}–${spec.maxFloor}. kat).` }
    if (credit.score < spec.minScore) return { code: 'SCORE_TOO_LOW', why: `Kredi notu en az ${spec.minScore} olmalı (şimdi ${credit.score}).` }
    return null
  }
  const row = (id: LoanProduct, lend: number, extra: Partial<ProductRow> = {}, block: { code: string; why: string } | null = gate(id)): ProductRow => {
    const { rate, floorBound } = productRateQuote(pf, month, id)
    const spec = PRODUCTS[id]
    const terms = id === 'kosgeb' ? [{ months: spec.terms[0], instalment: annuity(lend, 0, KOSGEB.months) }] : spec.terms.map((months) => ({ months, instalment: annuity(lend, rate, months) }))
    return { id, label: spec.label, purpose: spec.purpose, floor: spec.floor, available: block === null, code: block?.code ?? null, why: block?.why ?? null, limit: block ? 0 : lend, rate, floorBound, terms, ...extra }
  }

  const kobiRoom = kobiLimit(pf)
  const kobi = row('kobi', kobiRoom, {}, gate('kobi') ?? (kobiRoom <= 0 ? { code: 'OVER_LIMIT', why: 'Limit dolu: limit son altı ayın gelirinden gelir.' } : null))
  const next = kosgebNext(credit)
  const kosgebOpen = credit.loans.some((loan) => loan.product === 'kosgeb')
  const kosgeb = row('kosgeb', kosgebAmount(pf.seed, month), { chance: kosgebChance(pf.reputation), nextApplication: Math.max(month, next) },
    gate('kosgeb') ?? (kosgebOpen ? { code: 'KOSGEB_OPEN', why: 'Açık bir KOSGEB desteğin var.' }
      : month < next ? { code: 'KOSGEB_WAIT', why: `Yılda bir başvurulur: sıradaki başvuru ${monthYearText(next)}.` } : null))
  const building = buildingOffer(pf, month, restructured)
  const invest = row('invest', building && !building.owned ? building.loan : 0, {},
    gate('invest') ?? (!building ? { code: 'LEVEL_REQUIRED', why: 'Ofis binası 4. ve 5. katta satın alınır.' } : building.owned ? { code: 'BUILDING_OWNED', why: 'Bina zaten senin.' } : null))

  const loans = credit.loans.map((loan) => loanRow(loan, pf.seed, month))
  const floating = credit.loans.some((loan) => loan.spread !== undefined)
  return {
    month,
    score: { value: credit.score, band: { id: band.id, label: band.label, min: band.min, max: upper ? upper.min - 1 : 1_900 }, next: upper ? { label: upper.label, min: upper.min } : null, reasons: latestReasons(pf) },
    overdraft: { on: overdraft, limit, used, usedPercent: limit > 0 ? Math.round(used * 100 / limit) : used > 0 ? 100 : 0, rate: kmhRate, interestNext: monthlyInterest(Math.min(used, limit), kmhRate) },
    products: [kobi, invest, kosgeb],
    loans,
    debt: loanDebt(pf),
    instalments: loans.reduce((sum, loan) => sum + loan.next, 0),
    policy: {
      rate: policyRate(pf.seed, yearOf(month)),
      previous: policyRate(pf.seed, Math.max(1, yearOf(month) - 1)),
      news: rateNews(pf.seed, month, floating),
    },
    building,
  }
}

/** The building card on floors 4 and 5: price, financing, the rent it replaces and its payback. */
function buildingOffer(pf: StatusPortfolio, month: number, restructured: boolean): BuildingOffer | null {
  if (!isBuildingFloor(pf.level)) return null
  const level = pf.level
  const owned = ownedBuilding(pf)
  const value = buildingValue(pf.seed, month, level)
  const fee = buildingFee(value)
  const down = downPayment(value)
  const { rate, floorBound } = productRateQuote(pf, month, 'invest')
  const rent = officeCosts(level, priceIndex(pf.seed, month)).rent
  const upkeep = owned ? buildingUpkeep(pf, month) : buildingUpkeep({ ...pf, credit: { ...creditOf(pf), building: { level, since: month, price: value } } }, month)
  const saving = rent - upkeep
  const score = creditOf(pf).score
  const block = owned ? { code: 'BUILDING_OWNED', why: 'Bina zaten senin.' }
    : restructured ? { code: 'RESTRUCTURING', why: 'Yeniden yapılandırma borcu bitmeden yatırım kredisi verilmez; bina ancak peşin alınır.' }
    : score < PRODUCTS.invest.minScore ? { code: 'SCORE_TOO_LOW', why: `Yatırım kredisi için kredi notu en az ${PRODUCTS.invest.minScore} olmalı; bina ancak peşin alınır.` }
    : null
  return {
    level, owned: !!owned, since: owned?.since ?? null, value, downPayment: down, fee, loan: value - down, rate,
    floatingRate: productRate(pf, month, 'invest', true), floorBound, instalment: annuity(value - down, rate, PRODUCTS.invest.terms[0]),
    rent, upkeep, payback: saving > 0 ? Math.ceil((value + fee) / saving) : null, saleValue: buildingSale(pf.seed, month, level),
    available: block === null, code: block?.code ?? null, why: block?.why ?? null,
  }
}

/** Shown under the building card: the purchase in one line. */
export const BUILDING_TERMS_TEXT = `Peşinat %${DOWN_PAYMENT_PERCENT}, tapu masrafı %${BUILDING_FEE_PERCENT}; kalan 60 ay yatırım kredisiyle. Kira kalkar, bakım gideri kalır. Üst kata taşınırken bina satılır.`
