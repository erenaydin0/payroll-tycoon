/**
 * E4 credit and the building: the score, every product (overdraft, KOBİ, investment, KOSGEB), the actions with their
 * rejections, the close (instalments, overdraft interest, missed instalments, restructuring), the orders, the
 * building purchase and sale, the selector, the validators and determinism under the clock.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { startClock } from './game/clockActions'
import { HOUR_MS, MINUTE_MS } from './game/clock'
import { applyOrders } from './game/orderRules'
import { stepReducer } from './game/stepReducer'
import { sellBuilding } from './game/creditActions'
import { creditNews } from './game/creditNews'
import { emptySummary, isValidSummary as isValidAwaySummary } from './game/summary'
import { monthlyDepositRate, policyRate } from './bank'
import { yearOf } from './inflation'
import { grossSalary } from './economy'
import { forecast } from './forecast'
import { companyValueParts } from './valuation'
import {
  createPortfolio, monthCosts, validatePortfolio, type Employee, type OfficeLevel, type Portfolio, type PortfolioReport,
} from './portfolio'
import {
  BUILDING_FEE_PERCENT, CLEAN_CAP, DOWN_PAYMENT_PERCENT, FLOATING_DISCOUNT, KOKSAL_DISCOUNT, KOSGEB, LATE_SPREAD, MISSED_FEE_PERCENT, NO_FLOW, PRODUCTS,
  FLOATING_FLOOR_MARGIN, RATE_FLOOR_MARGIN, productRateQuote, SCORE, SCORE_BANDS, SCORE_MAX, SCORE_START, SPREAD, UPKEEP_PERMILLE, annuity, buildingFee, buildingSale, buildingValue, creditOf, creditPlan, distressed,
  downPayment, flowNet, isValidCredit, isValidCreditLines, isValidFlow, kmhLimit, kobiLimit, kosgebAmount, kosgebApproved, kosgebChance, loanDue, loanDebt,
  minLoan, monthlyInterest, netCredit, newLoan, policyChange, productRate, rateNews, scoreBand, scoreChange, settleCredit, type Credit, type Loan,
} from './portfolio/creditRules'
import { BUILDING_TERMS_TEXT, creditStatus } from './portfolio/credit'
import { RESTRUCTURE_AFTER, redMonths, restructure, restructuringDue } from './portfolio/restructuring'
import { atPrices } from './testing/atPrices'
import { playMonth, startGame, withDevs } from './balanceBot'

const SEED = 7
const MONTH = 51
const RICH = 1_000_000_000_000
const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)

const person = (id: string): Employee => ({
  id, name: `Kişi ${id}`, archetype: 'steady', born: -300, capacity: 260, salary: grossSalary(3), tenure: 20, trainings: 0, trait: 'steady', morale: 70, level: 3,
  gear: { computer: 'new', pieces: {} },
})

/** The last three closes of a played game (the smart bot, month 48–50): a real history with a sizeable income. */
function history(): PortfolioReport[] {
  let s = startGame(SEED)
  while (s.month < MONTH) s = playMonth(s, withDevs)
  return s.portfolio!.history.slice(-3)
}
const HISTORY = history()

/** A year-5 office on `level`, first week of the month, two employees and `cash`. */
function office(level: OfficeLevel, over: Partial<Portfolio> = {}, cash = RICH): GameState {
  const start = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const base = createPortfolio(SEED, MONTH - 1, 0)
  const employees = level === 1 ? [] : [person('e1'), person('e2')]
  const pf = atPrices({ ...base, level, reputation: 60, tekir: level >= 2, koksal: level >= 4, employees, history: HISTORY, week: 1, ...over }, MONTH)
  return { ...start, phase: 'week', month: MONTH, cash, monthStartingCash: cash, portfolio: pf }
}

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
const code = (s: GameState) => s.feedback?.code
const valid = (s: GameState) => {
  const checked = validateGameState(s)
  if (!checked.ok) throw new Error(`month ${s.month}: ${checked.reason}`)
}
const credit = (over: Partial<Credit> = {}): Credit => ({ score: SCORE_START, loans: [], next: 1, ...over })
/** Plays the rest of the month in step mode (events resolved with their first choice) and closes it. */
function closeTheMonth(s: GameState): GameState {
  while (s.portfolio!.week <= 4 && s.phase === 'week') {
    s = s.portfolio!.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s
    const next = gameReducer(s, { type: 'WORK_WEEK' })
    if (next === s || next.portfolio!.week === s.portfolio!.week && next.phase === s.phase) break
    s = next
  }
  valid(s)
  return gameReducer(s, { type: 'NEXT_MONTH' })
}
/** A month that seed SEED's KOSGEB board approves (and one it declines) at reputation 60. */
const approvedMonth = Array.from({ length: 60 }, (_, i) => MONTH + i).find((m) => kosgebApproved(SEED, m, 60))!
const declinedMonth = Array.from({ length: 60 }, (_, i) => MONTH + i).find((m) => !kosgebApproved(SEED, m, 60))!

describe('credit score', () => {
  it('bands and their Turkish names cover 0–1900', () => {
    expect(SCORE_BANDS.map((b) => b.label)).toEqual(['En riskli', 'Orta riskli', 'Az riskli', 'İyi', 'Çok iyi'])
    expect(scoreBand(0).label).toBe('En riskli')
    expect(scoreBand(699).label).toBe('En riskli')
    expect(scoreBand(700).label).toBe('Orta riskli')
    expect(scoreBand(SCORE_START).label).toBe('Az riskli')
    expect(scoreBand(1_500).label).toBe('İyi')
    expect(scoreBand(SCORE_MAX).label).toBe('Çok iyi')
  })

  it('raises: a clean month up to the cap, paid instalments without a cap', () => {
    expect(scoreChange(1_100, { paid: 0, missed: 0, endingCash: 0, limit: 0 }).score).toBe(1_100 + SCORE.clean)
    expect(scoreChange(CLEAN_CAP - 1, { paid: 0, missed: 0, endingCash: 5, limit: 0 }).score).toBe(CLEAN_CAP)
    expect(scoreChange(CLEAN_CAP, { paid: 0, missed: 0, endingCash: 5, limit: 0 }).score).toBe(CLEAN_CAP)
    expect(scoreChange(CLEAN_CAP, { paid: 2, missed: 0, endingCash: 5, limit: 0 }).score).toBe(CLEAN_CAP + 2 * SCORE.paid)
    expect(scoreChange(SCORE_MAX, { paid: 3, missed: 0, endingCash: 5, limit: 0 }).score).toBe(SCORE_MAX)
  })

  it('lowers: overdraft use by share, a close beyond the limit, a missed instalment; never below 0', () => {
    const at = (endingCash: number, limit = 100, missed = 0) => scoreChange(1_000, { paid: 0, missed, endingCash, limit })
    expect(at(-10).score).toBe(1_000 + SCORE.kmhLow)
    expect(at(-60).score).toBe(1_000 + SCORE.kmhMid)
    expect(at(-90).score).toBe(1_000 + SCORE.kmhHigh)
    expect(at(-101).score).toBe(1_000 + SCORE.late)
    expect(at(0, 100, 1).score).toBe(1_000 + SCORE.missed)
    expect(scoreChange(10, { paid: 0, missed: 2, endingCash: -500, limit: 0 }).score).toBe(0)
    expect(at(-60).reasons).toEqual([{ text: 'Esnek hesabın yarısından fazlası kullanıldı', points: SCORE.kmhMid }])
    expect(at(-101).reasons[0].text).toBe('Ay, esnek hesap limitinin de altında kapandı: vergi ve SGK gecikti')
  })

  it('gates rates and limits by band', () => {
    const pf = { seed: SEED, history: HISTORY, koksal: false }
    const low = { ...pf, credit: credit({ score: 500 }) }
    const high = { ...pf, credit: credit({ score: 1_800 }) }
    expect(productRate(low, MONTH, 'kobi') - productRate(high, MONTH, 'kobi')).toBe(1_200 + 600)
    expect(kmhLimit(low)).toBeLessThan(kmhLimit({ ...pf, credit: credit() }))
    expect(kmhLimit(high)).toBeGreaterThan(kmhLimit({ ...pf, credit: credit() }))
    expect(Math.abs(kobiLimit(high) - kobiLimit({ ...pf, credit: credit() }) * 1.5)).toBeLessThanOrEqual(1)
  })
})

describe('products and rates', () => {
  it('rates follow the policy rate with the product spread, the band, Köksal Bey and floating', () => {
    const pf = { seed: SEED, history: HISTORY, koksal: false, credit: credit() }
    const policy = policyRate(SEED, yearOf(MONTH)) * 100
    expect(productRate(pf, MONTH, 'kmh')).toBe(policy + SPREAD.kmh)
    expect(productRate(pf, MONTH, 'kobi')).toBe(policy + SPREAD.kobi)
    expect(productRate(pf, MONTH, 'invest')).toBe(policy + SPREAD.invest)
    expect(productRate(pf, MONTH, 'invest', true)).toBe(policy + SPREAD.invest - FLOATING_DISCOUNT)
    expect(productRate({ ...pf, koksal: true }, MONTH, 'kobi')).toBe(policy + SPREAD.kobi - KOKSAL_DISCOUNT)
    expect(productRate(pf, MONTH, 'kosgeb')).toBe(0)
  })

  it('limits come from recent income; the KOBİ limit shrinks by what is owed', () => {
    const income = (n: number) => Math.round(HISTORY.slice(-n).reduce((s, r) => s + r.income, 0) / Math.min(n, HISTORY.length))
    const pf = { history: HISTORY, credit: credit() }
    expect(kmhLimit(pf)).toBe(income(3))
    expect(kobiLimit(pf)).toBe(income(6) * 3)
    const loan = newLoan(credit(), 'kobi', MONTH, 1_000_000, 12, 4_000)
    expect(kobiLimit({ ...pf, credit: credit({ loans: [loan], next: 2 }) })).toBe(income(6) * 3 - 1_000_000)
  })

  it('annuities, grace and floating instalments', () => {
    expect(annuity(1_200, 0, 12)).toBe(100)
    expect(annuity(1_000_000, 1_200, 12)).toBe(Math.ceil(1_000_000 * 0.01 / (1 - Math.pow(1.01, -12))))
    const kosgeb = newLoan(credit(), 'kosgeb', MONTH, 900_000, 24, 0)
    expect(kosgeb).toMatchObject({ id: 'L1', grace: KOSGEB.grace, months: KOSGEB.months, rate: 0, instalment: 50_000 })
    expect(loanDue(kosgeb, SEED, MONTH).due).toBe(0)
    expect(loanDue({ ...kosgeb, grace: 0 }, SEED, MONTH)).toMatchObject({ due: 50_000, interest: 0 })
    // Fixed: the signed rate. Floating: next year's policy rate plus the spread.
    const year = Array.from({ length: 20 }, (_, i) => 13 + 12 * i).find((m) => policyChange(SEED, m))!
    const rate = policyRate(SEED, yearOf(year) - 1) * 100 + 800
    const fixed = newLoan(credit(), 'invest', year - 1, 10_000_000, 60, rate)
    const floating = newLoan(credit(), 'invest', year - 1, 10_000_000, 60, rate, 800)
    expect(loanDue(fixed, SEED, year).rate).toBe(rate)
    expect(loanDue(floating, SEED, year).rate).toBe(policyRate(SEED, yearOf(year)) * 100 + 800)
    expect(loanDue(floating, SEED, year).instalment).not.toBe(fixed.instalment)
  })

  it('KOSGEB: indexed amount, approval chance by reputation, a seeded roll', () => {
    expect(kosgebAmount(SEED, 1)).toBe(KOSGEB.amount)
    expect(kosgebAmount(SEED, MONTH)).toBeGreaterThan(KOSGEB.amount)
    expect([kosgebChance(0), kosgebChance(55), kosgebChance(100)]).toEqual([10, 55, 90])
    expect(kosgebApproved(SEED, MONTH, 60)).toBe(kosgebApproved(SEED, MONTH, 60))
    expect(approvedMonth).toBeDefined()
    expect(declinedMonth).toBeDefined()
  })

  it('rate news on Januaries with a change, in Turkish', () => {
    const year = Array.from({ length: 20 }, (_, i) => 13 + 12 * i).find((m) => policyChange(SEED, m))!
    const { from, to } = policyChange(SEED, year)!
    expect(rateNews(SEED, year)).toBe(`Merkez Bankası kararı: politika faizi %${from} → %${to}. Yeni krediler yeni faizle verilir.`)
    expect(rateNews(SEED, year, true)).toContain('Değişken faizli kredinin taksiti yeni faizle hesaplanır.')
    expect(rateNews(SEED, year + 1)).toBeNull()
    expect(policyChange(SEED, 1)).toBeNull()
  })
})

describe('TAKE_LOAN', () => {
  it('KOBİ: the money is in the cash at once, booked as credit flow; instalments come at the close', () => {
    const s = office(2)
    const limit = kobiLimit(s.portfolio!)
    expect(limit).toBeGreaterThan(minLoan(SEED, MONTH))
    const taken = run(s, { type: 'TAKE_LOAN', product: 'kobi', amount: limit, months: 24 })
    expect(code(taken)).toBe('LOAN_TAKEN')
    expect(taken.cash).toBe(s.cash + limit)
    expect(taken.portfolio!.creditFlow).toEqual({ ...NO_FLOW, drawn: limit })
    const loan = taken.portfolio!.credit!.loans[0]
    const rate = productRate(s.portfolio!, MONTH, 'kobi')
    expect(loan).toMatchObject({ id: 'L1', product: 'kobi', amount: limit, balance: limit, months: 24, grace: 0, rate, instalment: annuity(limit, rate, 24) })
    expect(taken.feedback!.message).toContain('24 ay boyunca ay sonunda')
    valid(taken)

    const closed = closeTheMonth(taken)
    const report = closed.portfolio!.history.at(-1)!
    expect(report.credit).toMatchObject({ paid: 1, missed: 0, drawn: limit, interest: monthlyInterest(limit, rate) })
    expect(report.credit!.principal).toBe(loan.instalment - monthlyInterest(limit, rate))
    expect(closed.portfolio!.credit!.loans[0]).toMatchObject({ months: 23, balance: limit - report.credit!.principal })
    expect(closed.portfolio!.creditFlow).toBeUndefined()
    valid(closed)
  })

  it('rejections with their codes', () => {
    const s = office(2)
    const take = (state: GameState, product: string, amount = minLoan(SEED, MONTH), months?: number) =>
      code(run(state, { type: 'TAKE_LOAN', product: product as 'kobi', amount, ...(months !== undefined && { months }) }))
    expect(take(s, 'kmh')).toBe('KMH_AUTOMATIC')
    expect(take(s, 'invest')).toBe('INVEST_FOR_BUILDING')
    expect(take(s, 'mortgage')).toBe('UNKNOWN_PRODUCT')
    expect(take(office(1), 'kobi')).toBe('LEVEL_REQUIRED')
    expect(take(office(4), 'kosgeb')).toBe('LEVEL_TOO_HIGH')
    expect(take(office(2, { credit: credit({ score: 600 }) }), 'kobi')).toBe('SCORE_TOO_LOW')
    expect(take(office(2, { restructuring: { month: MONTH - 2, count: 1, debt: 100, instalment: 10 } }), 'kobi')).toBe('RESTRUCTURING')
    expect(take(s, 'kobi', minLoan(SEED, MONTH) - 1)).toBe('BAD_AMOUNT')
    expect(take(s, 'kobi', 1.5)).toBe('BAD_AMOUNT')
    expect(take(s, 'kobi', minLoan(SEED, MONTH), 18)).toBe('BAD_TERM')
    expect(take(s, 'kobi', kobiLimit(s.portfolio!) + 1)).toBe('OVER_LIMIT')
    expect(take(s, 'kosgeb', kosgebAmount(SEED, MONTH) + 1)).not.toBe('LOAN_TAKEN')
    expect(take({ ...s, cash: Number.MAX_SAFE_INTEGER }, 'kobi')).toBe('AMOUNT_OVERFLOW')
    const rejected = run(s, { type: 'TAKE_LOAN', product: 'kobi', amount: 1 })
    expect(rejected.feedback!.message).toContain('Kredi tutarı en az')
    expect(rejected.cash).toBe(s.cash)
  })

  it('KOSGEB: interest free with six months grace, once a year; a decline also waits a year', () => {
    const at = (month: number, over: Partial<Portfolio> = {}) => ({ ...office(2, over), month })
    const amount = kosgebAmount(SEED, approvedMonth)
    const taken = run(at(approvedMonth), { type: 'TAKE_LOAN', product: 'kosgeb', amount })
    expect(code(taken)).toBe('LOAN_TAKEN')
    expect(taken.portfolio!.credit).toMatchObject({ kosgebAt: approvedMonth, loans: [{ product: 'kosgeb', rate: 0, grace: 6, months: 18 }] })
    expect(taken.feedback!.message).toBe(`KOSGEB desteği onaylandı: ${taken.feedback!.message.split(': ')[1].split(' kasada')[0]} kasada. 6 ay ödemesiz, sonra 18 ay ${taken.feedback!.message.split('sonra 18 ay ')[1]}`)
    expect(code(run(taken, { type: 'TAKE_LOAN', product: 'kosgeb', amount }))).toBe('KOSGEB_OPEN')
    const declined = run(at(declinedMonth), { type: 'TAKE_LOAN', product: 'kosgeb', amount: kosgebAmount(SEED, declinedMonth) })
    expect(code(declined)).toBe('KOSGEB_DECLINED')
    expect(declined.feedback!.kind).toBe('warning')
    expect(declined.cash).toBe(RICH)
    expect(declined.portfolio!.credit!.kosgebAt).toBe(declinedMonth)
    expect(code(run({ ...declined, month: declinedMonth + 11 }, { type: 'TAKE_LOAN', product: 'kosgeb', amount: kosgebAmount(SEED, declinedMonth + 11) }))).toBe('KOSGEB_WAIT')
    // Grace: nothing is due for six closes.
    const closed = closeTheMonth(taken)
    expect(closed.portfolio!.history.at(-1)!.credit).toMatchObject({ paid: 0, principal: 0, interest: 0 })
    expect(closed.portfolio!.credit!.loans[0].grace).toBe(5)
  })
})

describe('REPAY_LOAN', () => {
  const withLoan = () => run(office(2), { type: 'TAKE_LOAN', product: 'kobi', amount: 10_000_000, months: 12 })

  it('a part payment keeps the term and lowers the instalment; a full one closes the loan', () => {
    const s = withLoan()
    const loan = s.portfolio!.credit!.loans[0]
    const part = run(s, { type: 'REPAY_LOAN', loanId: 'L1', amount: 4_000_000 })
    expect(code(part)).toBe('LOAN_REPAID')
    expect(part.cash).toBe(s.cash - 4_000_000)
    expect(part.portfolio!.credit!.loans[0]).toMatchObject({ balance: 6_000_000, months: 12, instalment: annuity(6_000_000, loan.rate, 12) })
    expect(part.portfolio!.creditFlow).toEqual({ drawn: 10_000_000, repaid: 4_000_000, property: 0 })
    valid(part)
    const full = run(part, { type: 'REPAY_LOAN', loanId: 'L1' })
    expect(full.portfolio!.credit!.loans).toEqual([])
    expect(full.feedback!.message).toContain('KOBİ kredisi kapandı')
    valid(full)
  })

  it('rejections', () => {
    const s = withLoan()
    expect(code(run(s, { type: 'REPAY_LOAN', loanId: 'L9' }))).toBe('UNKNOWN_LOAN')
    expect(code(run(s, { type: 'REPAY_LOAN', loanId: 'L1', amount: 0 }))).toBe('BAD_AMOUNT')
    expect(code(run(s, { type: 'REPAY_LOAN', loanId: 'L1', amount: 10_000_001 }))).toBe('BAD_AMOUNT')
    expect(code(run({ ...s, cash: 100 }, { type: 'REPAY_LOAN', loanId: 'L1' }))).toBe('INSUFFICIENT_CASH')
  })
})

describe('the close: overdraft, missed instalments, restructuring', () => {
  const pf = { seed: SEED, history: HISTORY, koksal: false, credit: credit(), creditFlow: undefined }

  it('the overdraft charges its rate inside the limit; beyond it (or with the order off) the late rate', () => {
    const limit = kmhLimit(pf)
    const rate = productRate(pf, MONTH, 'kmh')
    const inside = creditPlan(pf, MONTH, -limit, true)
    expect(inside).toMatchObject({ limit, kmh: monthlyInterest(limit, rate), late: 0 })
    const beyond = creditPlan(pf, MONTH, -limit - 1_000_000, true)
    expect(beyond.late).toBe(monthlyInterest(1_000_000, rate + LATE_SPREAD))
    const off = creditPlan(pf, MONTH, -limit, false)
    expect(off).toMatchObject({ limit: 0, kmh: 0, late: monthlyInterest(limit, rate + LATE_SPREAD) })
    expect(creditPlan(pf, MONTH, 5, true).cost).toBe(0)
  })

  it('KMH absorbs a shortfall first; only beyond the limit is an instalment missed, and three such closes restructure', () => {
    const loan = newLoan(credit(), 'kobi', MONTH - 2, 10_000_000, 12, 5_000)
    const owing = { ...pf, credit: credit({ loans: [loan], next: 2 }) }
    const plan = creditPlan(owing, MONTH, 0, true)
    const due = loanDue(loan, SEED, MONTH).due
    // Inside the overdraft: paid, cash goes negative.
    const absorbed = settleCredit(owing, MONTH, plan, due - plan.limit)
    expect(absorbed.lines).toMatchObject({ paid: 1, missed: 0 })
    expect(absorbed.cash).toBe(-plan.limit)
    expect(distressed({ endingCash: absorbed.cash, credit: absorbed.lines })).toBe(false)
    // Beyond it: missed, interest and the late fee join the balance, the score drops.
    const missed = settleCredit(owing, MONTH, plan, due - plan.limit - 1)
    expect(missed.lines).toMatchObject({ paid: 0, missed: 1, unpaid: plan.interest })
    expect(missed.credit.loans[0]).toMatchObject({ months: 12, missed: 1, balance: loan.balance + plan.interest + Math.round(due * MISSED_FEE_PERCENT / 100) })
    expect(missed.credit.score).toBeLessThan(SCORE_START + SCORE.missed + 1)
    expect(distressed({ endingCash: missed.cash, credit: missed.lines })).toBe(true)
    // Overdraft off: any deficit misses.
    const strict = settleCredit(owing, MONTH, creditPlan(owing, MONTH, 0, false), due - 1)
    expect(strict.lines.missed).toBe(1)

    const report = (month: number, endingCash: number, lines = absorbed.lines) => ({ month, endingCash, credit: lines })
    const used = [report(MONTH - 3, -plan.limit), report(MONTH - 2, -plan.limit), report(MONTH - 1, -plan.limit)]
    expect(redMonths({ history: used })).toBe(0)
    const red = [report(MONTH - 3, 0, missed.lines), report(MONTH - 2, -plan.limit - 1), report(MONTH - 1, 0, missed.lines)]
    expect(redMonths({ history: red })).toBe(RESTRUCTURE_AFTER)
    expect(restructuringDue({ history: red })).toBe(true)
  })

  it('restructuring folds every loan into the debt, clears them, keeps the building and drops the score', () => {
    const s = office(4)
    const loan = newLoan(credit(), 'kobi', MONTH - 2, 10_000_000, 12, 5_000)
    const building = { level: 4 as const, since: MONTH - 5, price: buildingValue(SEED, MONTH - 5, 4) }
    const p = { ...s.portfolio!, credit: credit({ score: 900, loans: [loan], next: 2, building }) }
    const r = restructure(p, MONTH, -3_000_000)
    expect(r.portfolio.credit).toMatchObject({ loans: [], building, score: 900 + SCORE.restructure })
    expect(r.portfolio.restructuring!.debt).toBeGreaterThanOrEqual(3_000_000 + 10_000_000)
    expect(r.notice.loans).toBe(10_000_000)
    expect(r.cash).toBe(0)
  })

  it('a step game in the red: the overdraft carries it, then missed instalments, then the restructuring (in that order)', () => {
    // A loan far beyond what the office earns: its instalment is a quarter of the overdraft limit, and the small office loses money every month.
    const base = office(2, {}, 0)
    const limit = kmhLimit(base.portfolio!)
    const rate = productRate(base.portfolio!, MONTH - 1, 'kobi')
    const loan = newLoan(credit(), 'kobi', MONTH - 1, Math.round(limit * 0.25 * 12 * 0.9), 12, rate)
    let s: GameState = { ...base, portfolio: { ...base.portfolio!, credit: credit({ loans: [loan], next: 2 }) } }
    valid(s)
    const seen: string[] = []
    for (let i = 0; i < 8 && !s.portfolio!.restructuring; i += 1) {
      s = closeTheMonth(s)
      const report = s.portfolio!.history.at(-1)!
      if (report.credit!.missed > 0) seen.push('missed')
      else if (report.endingCash < 0 && report.endingCash >= -report.credit!.limit) seen.push('kmh')
      else if (report.endingCash < -report.credit!.limit) seen.push('late')
      valid(s)
    }
    expect(s.portfolio!.restructuring).toBeDefined()
    expect(code(s)).toBe('RESTRUCTURED')
    expect(s.restructureNotice!.loans).toBeGreaterThan(0)
    expect(s.portfolio!.credit!.loans).toEqual([])
    expect(seen, seen.join(' ')).toContain('missed')
    // The overdraft carried the first closes; nothing was missed before it.
    expect(seen.indexOf('kmh'), seen.join(' ')).toBeGreaterThanOrEqual(0)
    expect(seen.indexOf('kmh')).toBeLessThan(seen.indexOf('missed'))
  })
})

describe('orders', () => {
  it('"erken kapat" pays the dearest loan down from the cash above the reserve; KOSGEB is left alone', () => {
    let s = run({ ...office(2), month: approvedMonth }, { type: 'TAKE_LOAN', product: 'kosgeb', amount: kosgebAmount(SEED, approvedMonth) })
    s = run(s, { type: 'TAKE_LOAN', product: 'kobi', amount: 10_000_000, months: 12 })
    const { state, decisions } = applyOrders(s, stepReducer)
    expect(state.portfolio!.credit!.loans.map((l) => l.product)).toEqual(['kosgeb'])
    expect(decisions.find((d) => d.kind === 'credit')!.text).toBe(`KOBİ kredisi: ${decisions.find((d) => d.kind === 'credit')!.text.split(': ')[1]}`)
    expect(decisions.find((d) => d.kind === 'credit')!.text).toContain('kredi kapandı')
    const off = applyOrders(run(s, { type: 'SET_ORDERS', orders: { repay: false } }), stepReducer)
    expect(off.state.portfolio!.credit!.loans).toHaveLength(2)
    const poor = applyOrders({ ...s, cash: 10_000_000 }, stepReducer)
    expect(poor.state.portfolio!.credit!.loans).toHaveLength(2)
  })

  it('"KMH kullan" is on by default; switched off, the close charges the late rate on any deficit', () => {
    const s = office(2, {}, -1_000_000)
    expect(s.orders.kmh).toBe(true)
    const on = closeTheMonth({ ...s, monthStartingCash: -1_000_000 })
    const off = closeTheMonth(run({ ...s, monthStartingCash: -1_000_000 }, { type: 'SET_ORDERS', orders: { kmh: false } }))
    expect(on.portfolio!.history.at(-1)!.credit).toMatchObject({ late: 0 })
    expect(on.portfolio!.history.at(-1)!.credit!.kmh).toBeGreaterThan(0)
    expect(off.portfolio!.history.at(-1)!.credit).toMatchObject({ kmh: 0, limit: 0 })
    expect(off.portfolio!.history.at(-1)!.credit!.late).toBeGreaterThan(0)
    expect(code(run(s, { type: 'SET_ORDERS', orders: { repayReserve: 0 } }))).not.toBe(code(run(s, { type: 'SET_ORDERS', orders: { repayReserve: 6 } })))
  })
})

describe('building', () => {
  it('bought with an investment loan: down payment and fee from the cash, no rent, upkeep instead', () => {
    const s = office(4)
    const price = buildingValue(SEED, MONTH, 4)
    const fee = buildingFee(price)
    const down = downPayment(price)
    const bought = run(s, { type: 'BUY_BUILDING', financing: 'loan' })
    expect(code(bought)).toBe('BUILDING_BOUGHT')
    expect(bought.cash).toBe(s.cash - down - fee)
    expect(bought.portfolio!.oneOff).toBe(s.portfolio!.oneOff + fee)
    expect(bought.portfolio!.creditFlow).toEqual({ drawn: 0, repaid: 0, property: down })
    expect(bought.portfolio!.credit).toMatchObject({ building: { level: 4, since: MONTH, price }, loans: [{ product: 'invest', amount: price - down, months: 60 }] })
    expect(bought.feedback!.message).toContain(`Peşinat %${DOWN_PAYMENT_PERCENT}`)
    expect(bought.feedback!.message).toContain(`tapu masrafı %${BUILDING_FEE_PERCENT}`)
    const costs = monthCosts(bought.portfolio!, MONTH)
    expect(costs.rent).toBe(0)
    expect(costs.upkeep).toBe(Math.round(price * UPKEEP_PERMILLE / 1_000))
    expect(monthCosts(s.portfolio!, MONTH).upkeep).toBe(0)
    valid(bought)
    const parts = companyValueParts(bought.portfolio!, bought.cash, MONTH).parts
    expect(parts.property).toBe(price)
    expect(parts.debt).toBe(-(price - down))
    expect(netCredit(bought.portfolio!)).toBe(price - Math.round(price * 4 / 100) - (price - down))

    const closed = closeTheMonth(bought)
    expect(closed.portfolio!.history.at(-1)!.upkeep).toBe(costs.upkeep)
    expect(closed.portfolio!.history.at(-1)!.credit).toMatchObject({ property: down, paid: 1 })
    valid(closed)
  })

  it('a floating loan keeps its spread; cash purchase takes the whole price', () => {
    const floating = run(office(4), { type: 'BUY_BUILDING', financing: 'loan', floating: true })
    const loan = floating.portfolio!.credit!.loans[0]
    expect(loan.spread).toBe(loan.rate - policyRate(SEED, yearOf(MONTH)) * 100)
    expect(floating.feedback!.message).toContain('değişken faiz')
    const price = buildingValue(SEED, MONTH, 4)
    const cash = run(office(4), { type: 'BUY_BUILDING', financing: 'cash' })
    expect(cash.cash).toBe(RICH - price - buildingFee(price))
    expect(cash.portfolio!.credit!.loans).toEqual([])
    expect(cash.feedback!.message).toContain('Bina peşin alındı')
    valid(cash)
  })

  it('rejections', () => {
    const buy = (s: GameState, financing: 'loan' | 'cash' = 'loan') => code(run(s, { type: 'BUY_BUILDING', financing }))
    expect(buy(office(3))).toBe('LEVEL_REQUIRED')
    expect(buy(run(office(4), { type: 'BUY_BUILDING', financing: 'cash' }))).toBe('BUILDING_OWNED')
    expect(code(run(office(4), { type: 'BUY_BUILDING', financing: 'lease' as 'cash' }))).toBe('BAD_FINANCING')
    expect(buy(office(4, { credit: credit({ score: 1_000 }) }))).toBe('SCORE_TOO_LOW')
    expect(buy(office(4, { credit: credit({ score: 1_000 }) }), 'cash')).toBe('BUILDING_BOUGHT')
    const restructuring = { month: MONTH - 2, count: 1, debt: 100, instalment: 10 }
    expect(buy(office(4, { restructuring }))).toBe('RESTRUCTURING')
    expect(buy(office(4, {}, 1_000))).toBe('INSUFFICIENT_CASH')
    expect(code(run(office(4), { type: 'SELL_BUILDING' }))).toBe('NO_BUILDING')
  })

  it('sold: the investment loan is paid from the price, the rest is cash; rent returns', () => {
    const bought = run(office(4), { type: 'BUY_BUILDING', financing: 'loan' })
    const later = { ...bought, month: MONTH + 14 }
    const sale = buildingSale(SEED, MONTH + 14, 4)
    const owed = loanDebt(bought.portfolio!)
    const sold = run(later, { type: 'SELL_BUILDING' })
    expect(code(sold)).toBe('BUILDING_SOLD')
    expect(sold.cash).toBe(later.cash + sale - owed)
    expect(sold.portfolio!.credit!.building).toBeUndefined()
    expect(sold.portfolio!.credit!.loans).toEqual([])
    expect(sold.portfolio!.creditFlow).toMatchObject({ property: bought.portfolio!.creditFlow!.property - sale, repaid: owed })
    expect(sold.feedback!.message).toContain('Kira bu aydan yeniden ödenir.')
    expect(monthCosts(sold.portfolio!, MONTH + 14).rent).toBeGreaterThan(0)
    expect(sellBuilding(office(4).portfolio!, MONTH)).toBeNull()
  })

  it('moving 4 → 5 sells the building with the move and counts it toward the cash term at book value', () => {
    const bought = run(office(4), { type: 'BUY_BUILDING', financing: 'cash' })
    const pf = bought.portfolio!
    // A building on a floor the company left no longer counts.
    expect(netCredit({ ...pf, level: 5 })).toBe(0)
    const moved = sellBuilding(pf, MONTH + 1)!
    expect(moved.cashIn).toBe(buildingSale(SEED, MONTH + 1, 4))
    expect(moved.text).toContain('Bina')
  })
})

describe('selector and forecast', () => {
  it('creditStatus: score, overdraft, products with reasons, loans, the policy rate and the building', () => {
    const s = run(office(2), { type: 'TAKE_LOAN', product: 'kobi', amount: 10_000_000, months: 12 })
    const status = creditStatus(s.portfolio!, MONTH, -1_000_000)
    expect(status.score).toMatchObject({ value: SCORE_START, band: { label: 'Az riskli', min: 1_100, max: 1_499 }, next: { label: 'İyi', min: 1_500 } })
    expect(status.overdraft).toMatchObject({ on: true, limit: kmhLimit(s.portfolio!), used: 1_000_000 })
    expect(status.products.map((p) => p.id)).toEqual(['kobi', 'invest', 'kosgeb'])
    expect(status.products[0]).toMatchObject({ available: true, code: null, terms: [{ months: 12 }, { months: 24 }, { months: 36 }] })
    expect(status.products[1]).toMatchObject({ available: false, code: 'LEVEL_REQUIRED', why: '4. kattan itibaren verilir.' })
    expect(status.loans[0]).toMatchObject({ id: 'L1', label: 'KOBİ kredisi', balance: 10_000_000, payoff: 10_000_000, months: 12, endsMonth: MONTH + 11 })
    expect(status.loans[0].interestLeft).toBeGreaterThan(0)
    expect(status.debt).toBe(10_000_000)
    expect(status.building).toBeNull()
    expect(status.policy.rate).toBe(policyRate(SEED, yearOf(MONTH)))

    const top = creditStatus(office(4).portfolio!, MONTH, RICH)
    expect(top.products.find((p) => p.id === 'kosgeb')).toMatchObject({ code: 'LEVEL_TOO_HIGH' })
    expect(top.products.find((p) => p.id === 'invest')!.available).toBe(true)
    const building = top.building!
    expect(building).toMatchObject({ level: 4, owned: false, value: buildingValue(SEED, MONTH, 4), available: true })
    expect(building.payback).toBeGreaterThan(12)
    expect(building.loan).toBe(building.value - building.downPayment)
    expect(BUILDING_TERMS_TEXT).toBe('Peşinat %20, tapu masrafı %4; kalan 60 ay yatırım kredisiyle. Kira kalkar, bakım gideri kalır. Üst kata taşınırken bina satılır.')
    const low = creditStatus(office(2, { credit: credit({ score: 600 }) }).portfolio!, MONTH, 0)
    expect(low.products[0]).toMatchObject({ code: 'SCORE_TOO_LOW', why: 'Kredi notu en az 700 olmalı (şimdi 600).' })
  })

  it('the forecast shows the instalments, the interest and the rent the building replaces', () => {
    const s = run(office(4), { type: 'TAKE_LOAN', product: 'kobi', amount: 10_000_000, months: 12 }, { type: 'BUY_BUILDING', financing: 'loan' })
    const f = forecast(s)
    expect(f.credit.instalments).toBe(creditStatus(s.portfolio!, MONTH, s.cash).instalments)
    expect(f.credit.interest).toBeGreaterThan(0)
    expect(f.credit.rentReplaced).toBeGreaterThan(0)
    expect(f.rent).toBe(0)
  })

  it('creditNews reports a close in the overdraft and a finished loan', () => {
    const s = office(2, { credit: credit({ loans: [{ ...newLoan(credit(), 'kobi', MONTH - 12, 1_000_000, 12, 4_000), months: 1, balance: 100_000 }], next: 2 }) }, -1_000_000)
    const closed = closeTheMonth({ ...s, monthStartingCash: -1_000_000 })
    const lines = creditNews(s.portfolio!, closed.portfolio!, closed.portfolio!.history.at(-1)!)
    expect(lines.some((l) => l.includes('KOBİ kredisi'))).toBe(true)
  })
})

describe('validators', () => {
  const loan: Loan = newLoan(credit(), 'kobi', MONTH, 1_000_000, 12, 4_000)
  it('credit: keys, loan ids, KOSGEB terms, the building floor', () => {
    expect(isValidCredit(credit({ loans: [loan], next: 2 }), MONTH, 2)).toBe(true)
    expect(isValidCredit({ ...credit(), extra: 1 }, MONTH, 2)).toBe(false)
    expect(isValidCredit(credit({ loans: [loan], next: 1 }), MONTH, 2)).toBe(false)
    expect(isValidCredit(credit({ loans: [loan, loan], next: 2 }), MONTH, 2)).toBe(false)
    expect(isValidCredit(credit({ loans: [{ ...loan, taken: MONTH + 1 }], next: 2 }), MONTH, 2)).toBe(false)
    expect(isValidCredit(credit({ loans: [{ ...loan, product: 'kosgeb' }], next: 2 }), MONTH, 2)).toBe(false) // KOSGEB is interest free
    expect(isValidCredit(credit({ loans: [{ ...loan, grace: 2 }], next: 2 }), MONTH, 2)).toBe(false) // only KOSGEB has grace
    expect(isValidCredit(credit({ loans: [{ ...loan, spread: 800 }], next: 2 }), MONTH, 2)).toBe(false) // only investment loans float
    expect(isValidCredit(credit({ score: SCORE_MAX + 1 }), MONTH, 2)).toBe(false)
    expect(isValidCredit(credit({ building: { level: 5, since: MONTH, price: 1 } }), MONTH, 4)).toBe(false)
    expect(isValidCredit(credit({ building: { level: 4, since: MONTH, price: 1 } }), MONTH, 5)).toBe(true)
  })

  it('flow, report lines and the away summary', () => {
    expect(isValidFlow(NO_FLOW)).toBe(true)
    expect(isValidFlow({ ...NO_FLOW, property: -5 })).toBe(true)
    expect(isValidFlow({ ...NO_FLOW, drawn: -1 })).toBe(false)
    expect(flowNet({ drawn: 10, repaid: 3, property: 2 })).toBe(5)
    const lines = { limit: 0, kmh: 0, interest: 10, late: 0, unpaid: 0, principal: 0, paid: 0, missed: 0, ...NO_FLOW, score: 1_100 }
    expect(isValidCreditLines(lines)).toBe(true)
    expect(isValidCreditLines({ ...lines, unpaid: 11 })).toBe(false)
    expect(isValidCreditLines({ ...lines, extra: 0 })).toBe(false)
    const summary = emptySummary(1, 5)
    expect(isValidAwaySummary({ ...summary, credit: { interest: 1, overdraft: 0, paid: 1, missed: 0 } })).toBe(true)
    expect(isValidAwaySummary({ ...summary, credit: { interest: -1, overdraft: 0, paid: 1, missed: 0 } })).toBe(false)
  })

  it('the portfolio check recomputes the cash through the credit lines and rejects a tampered loan', () => {
    const closed = closeTheMonth(run(office(2), { type: 'TAKE_LOAN', product: 'kobi', amount: 10_000_000, months: 12 }))
    const pf = closed.portfolio!
    const month = closed.month
    expect(validatePortfolio(pf, month).ok).toBe(true)
    const report = pf.history.at(-1)!
    expect(validatePortfolio({ ...pf, history: [...pf.history.slice(0, -1), { ...report, credit: { ...report.credit!, principal: report.credit!.principal + 1 } }] }, month).ok).toBe(false)
    expect(validatePortfolio({ ...pf, credit: { ...pf.credit!, loans: [{ ...pf.credit!.loans[0], balance: 0 }] } }, month).ok).toBe(false)
    // The in-month cash check includes the loan money.
    const taken = run(office(2), { type: 'TAKE_LOAN', product: 'kobi', amount: 10_000_000, months: 12 })
    expect(validateGameState({ ...taken, cash: taken.cash - 1 }).ok).toBe(false)
  })
})

describe('determinism under the clock', () => {
  it('one TICK equals many TICKs with a loan, the building and the overdraft running', () => {
    for (const pattern of [1, 2, 3]) {
      const base = run(office(4, {}, 2 * buildingValue(SEED, MONTH, 4)), { type: 'BUY_BUILDING', financing: 'loan' }, { type: 'TAKE_LOAN', product: 'kobi', amount: 10_000_000, months: 12 }, { type: 'SET_ORDERS', orders: { repay: false } })
      const started = gameReducer(startClock(base, T0), { type: 'APP_PAUSE', now: T0 })
      valid(started)
      const end = T0 + 7 * HOUR_MS + 11 * MINUTE_MS
      const once = gameReducer(started, { type: 'TICK', now: end })
      const steps = [...Array.from({ length: 6 }, (_, i) => T0 + Math.floor((i + 1) * pattern * 37 * MINUTE_MS) % (end - T0)).sort((a, b) => a - b), end]
      const split = steps.reduce((s, now) => gameReducer(s, { type: 'TICK', now }), started)
      expect(split, `pattern ${pattern}`).toEqual(once)
      expect(once.month).toBeGreaterThan(MONTH + 5)
      expect(once.portfolio!.history.at(-1)!.credit!.paid).toBeGreaterThan(0)
      valid(once)
    }
  })
})

describe('defaults', () => {
  it('a new game starts with no credit, the default orders and the starting score', () => {
    const s = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    expect(s.portfolio!.credit).toBeUndefined()
    expect(creditOf(s.portfolio!)).toEqual({ score: SCORE_START, loans: [], next: 1 })
    expect(s.orders).toMatchObject({ kmh: true, repay: true, repayReserve: 6 })
    expect(PRODUCTS.kosgeb).toMatchObject({ floor: 2, maxFloor: 3 })
  })
})

describe('rate floor: borrowing always costs more than a deposit earns', () => {
  const YEARS = Array.from({ length: 25 }, (_, i) => i + 1)
  const SEEDS = Array.from({ length: 40 }, (_, i) => 1 + i * 37)
  const bandScores = SCORE_BANDS.map((band) => band.min)
  const pfOf = (seed: number, score: number, koksal: boolean) => ({ seed, koksal, credit: credit({ score }) })

  it('every seed year 1–25 × band × Köksal × product × fixed/floating, also after the floating re-pricing', () => {
    let checked = 0
    for (const seed of SEEDS) for (const year of YEARS) {
      const month = 12 * (year - 1) + 1
      const policy = policyRate(seed, year) * 100
      // Deposits: the monthly rate compounds to the policy rate; a loan's monthly interest is rate / 12.
      const deposit = monthlyDepositRate(seed, month) / 1_000_000
      for (const score of bandScores) for (const koksal of [false, true]) {
        const pf = pfOf(seed, score, koksal)
        expect(productRate(pf, month, 'kosgeb')).toBe(0)
        for (const product of ['kmh', 'kobi', 'invest'] as const) for (const floating of product === 'invest' ? [false, true] : [false]) {
          const rate = productRate(pf, month, product, floating)
          const where = `seed ${seed} year ${year} score ${score} Köksal ${koksal} ${product} floating ${floating}`
          expect(rate, where).toBeGreaterThanOrEqual(policy + (floating ? FLOATING_FLOOR_MARGIN : RATE_FLOOR_MARGIN))
          expect(rate / 120_000, where).toBeGreaterThan(deposit)
          checked += 1
          if (!floating) continue
          // A floating loan signed now keeps its spread over every later year's policy rate.
          const loan = newLoan(credit(), 'invest', month, 10_000_000, 60, rate, rate - policy)
          expect(isValidCredit(credit({ loans: [loan], next: 2 }), month, 4), where).toBe(true)
          for (const later of YEARS.filter((y) => y > year && y <= year + 5)) {
            const at = 12 * (later - 1) + 1
            const due = loanDue(loan, seed, at)
            expect(due.rate, where).toBeGreaterThanOrEqual(policyRate(seed, later) * 100 + FLOATING_FLOOR_MARGIN)
            expect(due.rate / 120_000, where).toBeGreaterThan(monthlyDepositRate(seed, at) / 1_000_000)
          }
        }
      }
    }
    expect(checked).toBe(SEEDS.length * YEARS.length * bandScores.length * 2 * 4)
  })

  it('the discounts still matter where there is room: a better band or Köksal Bey is never dearer, and cheaper off the floor', () => {
    let strict = 0
    let bound = 0
    for (const seed of SEEDS.slice(0, 10)) for (const year of YEARS) {
      const month = 12 * (year - 1) + 1
      for (const product of ['kmh', 'kobi', 'invest'] as const) for (const floating of product === 'invest' ? [false, true] : [false]) for (const koksal of [false, true]) {
        const quotes = bandScores.map((score) => productRateQuote(pfOf(seed, score, koksal), month, product, floating))
        for (let i = 1; i < quotes.length; i += 1) {
          expect(quotes[i].rate).toBeLessThanOrEqual(quotes[i - 1].rate)
          if (!quotes[i].floorBound) { expect(quotes[i].rate).toBeLessThan(quotes[i - 1].rate); strict += 1 } else bound += 1
        }
        if (!koksal) continue
        for (const score of bandScores) {
          const without = productRateQuote(pfOf(seed, score, false), month, product, floating)
          const withKoksal = productRateQuote(pfOf(seed, score, true), month, product, floating)
          expect(withKoksal.rate).toBeLessThanOrEqual(without.rate)
          if (!withKoksal.floorBound) expect(withKoksal.rate).toBe(without.rate - KOKSAL_DISCOUNT)
        }
      }
    }
    expect(strict).toBeGreaterThan(0)
    expect(bound).toBeGreaterThan(0)
  })

  it('the floating rate is always the fixed rate less the discount; the stored spread is the effective one', () => {
    const top = office(4, { credit: credit({ score: SCORE_MAX }) })
    const fixed = productRateQuote(top.portfolio!, MONTH, 'invest')
    const floating = productRate(top.portfolio!, MONTH, 'invest', true)
    expect(floating).toBe(fixed.rate - FLOATING_DISCOUNT)
    const bought = run(top, { type: 'BUY_BUILDING', financing: 'loan', floating: true })
    const loan = bought.portfolio!.credit!.loans[0]
    expect(loan.rate).toBe(floating)
    expect(loan.spread).toBe(floating - policyRate(SEED, yearOf(MONTH)) * 100)
    expect(loan.spread).toBeGreaterThanOrEqual(FLOATING_FLOOR_MARGIN)
    expect(isValidCredit({ ...bought.portfolio!.credit!, loans: [{ ...loan, spread: FLOATING_FLOOR_MARGIN - 1 }] }, MONTH, 4)).toBe(false)
    const status = creditStatus(top.portfolio!, MONTH, RICH)
    expect(status.building!.floorBound).toBe(fixed.floorBound)
    expect(status.building!.floatingRate).toBe(floating)
    expect(status.products.find((p) => p.id === 'invest')!.floorBound).toBe(fixed.floorBound)
    expect(status.products.find((p) => p.id === 'kosgeb')!.floorBound).toBe(false)
  })
})
