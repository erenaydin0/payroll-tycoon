/** The words and numbers the credit screens read (src/game/creditView.ts) over `creditStatus`. */
import { describe, expect, it } from 'vitest'
import { grossSalary } from '../economy'
import { createPortfolio, type Employee, type OfficeLevel, type Portfolio, type PortfolioReport } from '../portfolio'
import { creditStatus } from '../portfolio/credit'
import { SCORE_MAX, annuity, monthlyInterest, newLoan, type Credit } from '../portfolio/creditRules'
import { atPrices } from '../testing/atPrices'
import { playMonth, startGame, withDevs } from '../balanceBot'
import {
  BUILDING_LOAN_MONTHS, bandEffectText, buildingQuote, clampAmount, kosgebLine, loanBounds, loanQuote, nextBandText, overdraftView, partialBounds, paybackText,
  payoffQuote, productTermsText, ratePercent, saleView, scheduleInterest, scoreBar, stepAmount,
} from './creditView'

const SEED = 7
const MONTH = 51
const RICH = 1_000_000_000_000

const person = (id: string): Employee => ({
  id, name: `Kişi ${id}`, archetype: 'steady', born: -300, capacity: 260, salary: grossSalary(3), tenure: 20, trainings: 0, trait: 'steady', morale: 70, level: 3,
  gear: { computer: 'new', pieces: {} },
})

function history(): PortfolioReport[] {
  let s = startGame(SEED)
  while (s.month < MONTH) s = playMonth(s, withDevs)
  return s.portfolio!.history.slice(-3)
}
const HISTORY = history()

function office(level: OfficeLevel, over: Partial<Portfolio> = {}): Portfolio {
  const base = createPortfolio(SEED, MONTH - 1, 0)
  const employees = level === 1 ? [] : [person('e1'), person('e2')]
  return atPrices({ ...base, level, reputation: 60, tekin: level >= 2, goksel: level >= 4, employees, history: HISTORY, week: 1, ...over }, MONTH)
}
const credit = (over: Partial<Credit> = {}): Credit => ({ score: 1_100, loans: [], next: 1, ...over })
const statusOf = (pf: Portfolio, cash = RICH, overdraft = true) => creditStatus(pf, MONTH, cash, overdraft)

describe('score bar', () => {
  it('has the five bands as wide as their share of 0..1.900 and the marker where the score is', () => {
    const bar = scoreBar(statusOf(office(2)))
    expect(bar.segments.map((s) => s.label)).toEqual(['En riskli', 'Orta riskli', 'Az riskli', 'İyi', 'Çok iyi'])
    expect(bar.segments.reduce((sum, s) => sum + s.percent, 0)).toBeCloseTo(100, 6)
    expect(bar.segments[0]).toMatchObject({ from: 0, to: 699 })
    expect(bar.segments[4]).toMatchObject({ from: 1_700, to: SCORE_MAX })
    expect(bar.segments.filter((s) => s.current).map((s) => s.id)).toEqual(['fair'])
    expect(bar.marker).toBeCloseTo(1_100 * 100 / SCORE_MAX, 6)
  })

  it('names the next band with the points missing, and the top band has none', () => {
    expect(nextBandText(statusOf(office(2)))).toBe('İyi bandı için 400 puan kaldı (faiz −3 puan, limit %125).')
    expect(nextBandText(statusOf(office(2, { credit: credit({ score: 1_850 }) })))).toMatch(/En yüksek banttasın/)
    expect(bandEffectText('risky')).toBe('Faiz +6 puan, limit %75')
    expect(bandEffectText('fair')).toBe('Baz faiz, limit %100')
  })
})

describe('overdraft', () => {
  it('says the late rate in one sentence when the order is off, nothing when on', () => {
    const on = overdraftView(statusOf(office(2)))
    expect(on.offText).toBeNull()
    const off = overdraftView(statusOf(office(2), -1_000_000, false))
    expect(off.offText).toContain(ratePercent(off.lateRate))
    expect(off.limit).toBe(0)
    expect(off.usedPercent).toBe(100)
    expect(off.nextInterest).toBe(monthlyInterest(1_000_000, off.lateRate))
    expect(on.nextInterest).toBe(statusOf(office(2)).overdraft.interestNext)
  })
})

describe('loan form', () => {
  it('has bounds inside the limit, steps that land on multiples and stays inside', () => {
    const status = statusOf(office(2))
    const kobi = status.products[0]
    const bounds = loanBounds(kobi, SEED, MONTH)!
    expect(bounds.max).toBe(kobi.limit)
    expect(bounds.min).toBeLessThanOrEqual(bounds.max)
    const up = stepAmount(bounds, bounds.min, 1)
    expect(up % bounds.step === 0 || up === bounds.max).toBe(true)
    expect(up).toBeGreaterThan(bounds.min)
    expect(stepAmount(bounds, bounds.max, 1)).toBe(bounds.max)
    expect(stepAmount(bounds, bounds.min, -1)).toBe(bounds.min)
    expect(stepAmount(bounds, bounds.max, -1)).toBeLessThan(bounds.max)
    expect(clampAmount(bounds, 0)).toBe(bounds.min)
    expect(clampAmount(bounds, bounds.max * 2)).toBe(bounds.max)
  })

  it('has no bounds for a product that cannot lend', () => {
    expect(loanBounds(statusOf(office(1)).products[0], SEED, MONTH)).toBeNull()
  })

  it('quotes the instalment the action will book, and the interest of the whole term', () => {
    const kobi = statusOf(office(2)).products[0]
    const quote = loanQuote(kobi, kobi.limit, 24)
    expect(quote.instalment).toBe(annuity(kobi.limit, kobi.rate, 24))
    expect(quote.instalment).toBe(kobi.terms.find((t) => t.months === 24)!.instalment)
    expect(quote.interest).toBeGreaterThan(0)
    expect(quote.interest).toBeLessThan(quote.instalment * 24 - kobi.limit + 24)
    expect(quote.text).toMatch(/^aylık taksit .* toplam faiz /)
    // Longer is cheaper a month and dearer in all.
    expect(loanQuote(kobi, kobi.limit, 36).instalment).toBeLessThan(quote.instalment)
    expect(loanQuote(kobi, kobi.limit, 36).interest).toBeGreaterThan(quote.interest)
  })

  it('quotes KOSGEB as interest free with six months of grace', () => {
    const kosgeb = statusOf(office(2)).products[2]
    const quote = loanQuote(kosgeb, kosgeb.limit, 24)
    expect(quote).toMatchObject({ interest: 0, grace: 6, months: 18 })
    expect(productTermsText(kosgeb)).toContain('6 ay ödemesiz')
    expect(kosgebLine(kosgeb)).toMatch(/^Onay şansı %\d+/)
  })
})

describe('early payoff', () => {
  const pf = office(2, { credit: credit({ loans: [newLoan(credit(), 'kobi', MONTH - 3, 600_000_000, 24, 4_000)] }) })
  const loan = statusOf(pf).loans[0]

  it('closes for the balance and saves all the interest left', () => {
    const quote = payoffQuote(loan, loan.balance)
    expect(quote).toMatchObject({ pays: loan.balance, balance: 0, closes: true, saved: loan.interestLeft })
    expect(loan.interestLeft).toBe(scheduleInterest(loan.balance, loan.rate, loan.months, loan.instalment))
  })

  it('keeps the term on a partial payment, lowering the instalment and saving some interest', () => {
    const quote = payoffQuote(loan, loan.balance / 2)
    expect(quote.closes).toBe(false)
    expect(quote.balance).toBe(loan.balance - quote.pays)
    expect(quote.instalment).toBeLessThan(loan.instalment)
    expect(quote.saved).toBeGreaterThan(0)
    expect(quote.saved).toBeLessThan(loan.interestLeft)
    const bounds = partialBounds(loan)
    expect(bounds.max).toBe(loan.balance)
    expect(bounds.min).toBeGreaterThan(0)
  })
})

describe('building', () => {
  const offer = () => statusOf(office(4)).building!

  it('quotes the loan (fixed or floating, 60 months) and the cash, with what is missing', () => {
    const b = offer()
    const fixed = buildingQuote(b, 'loan', false, RICH)
    expect(fixed).toMatchObject({ cashNow: b.downPayment + b.fee, loan: b.loan, rate: b.rate, months: BUILDING_LOAN_MONTHS, instalment: b.instalment, affordable: true, note: null })
    const floating = buildingQuote(b, 'loan', true, RICH)
    expect(floating.rate).toBe(b.floatingRate)
    expect(floating.instalment).toBeLessThanOrEqual(fixed.instalment)
    const cash = buildingQuote(b, 'cash', false, 0)
    expect(cash).toMatchObject({ cashNow: b.value + b.fee, loan: 0, instalment: 0, affordable: false })
    expect(cash.note).toMatch(/Kasada .* olmalı/)
  })

  it('says the payback in months and years, or that there is none', () => {
    const b = offer()
    expect(paybackText(b)).toMatch(/^\d+ ayda kendini öder \(~/)
    expect(paybackText({ ...b, payback: null })).toMatch(/geri dönüş yok/)
  })

  it('sale: the 4 % cost, the investment loan it closes and the cash left', () => {
    const owned = office(4, { credit: credit({ building: { level: 4, since: MONTH - 2, price: 10_000_000_000 } }) })
    const loan = newLoan(credit(), 'invest', MONTH - 2, 7_000_000_000, 60, 3_000)
    const withLoan = office(4, { credit: credit({ building: { level: 4, since: MONTH - 2, price: 10_000_000_000 }, loans: [loan] }) })
    const free = saleView(statusOf(owned).building!, statusOf(owned).loans)
    expect(free.cost).toBeGreaterThan(0)
    expect(free).toMatchObject({ loanPaid: 0, cashIn: free.proceeds })
    const sale = saleView(statusOf(withLoan).building!, statusOf(withLoan).loans)
    expect(sale.loanPaid).toBe(loan.balance)
    expect(sale.cashIn).toBe(sale.proceeds - loan.balance)
  })
})
