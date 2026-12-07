/** Deposit interest: the policy rate follows inflation a little below it, and the month report books it as taxable income. */
import { describe, expect, it } from 'vitest'
import { POLICY_RATE_GAP, depositInterest, monthlyDepositRate, policyRate } from './bank'
import { corporateTax } from './economy'
import { inflationPercent, priceIndex } from './inflation'
import { closeMonth, createPortfolio, validatePortfolio } from './portfolio'

describe('policy rate', () => {
  it('is the year’s inflation minus a small gap, never negative', () => {
    for (const seed of [1, 7, 42, 523]) {
      for (let year = 1; year <= 20; year += 1) {
        expect(policyRate(seed, year)).toBe(Math.max(0, inflationPercent(seed, year) - POLICY_RATE_GAP))
      }
    }
  })

  it('compounds to the yearly rate, so cash in the bank slowly loses to prices', () => {
    for (const seed of [3, 42]) {
      for (const year of [1, 5, 12]) {
        let cash = 100_000_000
        const january = (year - 1) * 12 + 1
        for (let month = january; month < january + 12; month += 1) cash += depositInterest(seed, month, cash)
        expect(Math.abs(cash / 100_000_000 - (1 + policyRate(seed, year) / 100))).toBeLessThan(0.001)
        // Real value after the next January step: a little below what was saved.
        const real = cash * priceIndex(seed, january) / priceIndex(seed, january + 12)
        expect(real).toBeLessThan(100_000_000)
        expect(real).toBeGreaterThan(100_000_000 * 0.96)
      }
    }
  })

  it('pays nothing on a negative or empty balance', () => {
    expect(depositInterest(42, 5, -1_000_000)).toBe(0)
    expect(depositInterest(42, 5, 0)).toBe(0)
    expect(depositInterest(42, 5, 10_000_000)).toBe(Math.floor(10_000_000 * monthlyDepositRate(42, 5) / 1_000_000))
  })
})

describe('month report', () => {
  it('books interest on the opening cash, taxes it with the profit and the validator checks it', () => {
    const pf = { ...createPortfolio(42, 30, 0), level: 2 as const }
    const { report } = closeMonth(pf, 30, 50_000_000)
    expect(report.interest).toBe(depositInterest(42, 30, 50_000_000))
    const profit = report.net + report.tax
    expect(report.tax).toBe(corporateTax(2, profit))
    expect(validatePortfolio({ ...pf, history: [report] }, 31).ok).toBe(true)
    const tampered = { ...report, interest: report.interest + 100, net: report.net + 100, endingCash: report.endingCash + 100 }
    expect(validatePortfolio({ ...pf, history: [tampered] }, 31).ok).toBe(false)
  })
})
