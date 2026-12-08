/** E2 rules: the January raise, corporate tax, severance by years worked, annual leave, the July interim card and indexed thresholds. */
import { describe, expect, it } from 'vitest'
import { CORPORATE_TAX_PERCENT, MINIMUM_WAGE, OFFICES, corporateTax, grossSalary, interimSalary, januarySalary, minimumWage, salaryBand, severancePay } from './economy'
import { INDEX_BASE, INTERIM_RAISE_INFLATION, goodsIndex, inflationPercent, interimRaiseDue, interimRaisePercent, priceIndex, priced, yearOf } from './inflation'
import { LEAVE_MIN_TENURE, LEAVE_WORK_SHARE, earnsLeave, insurancePremium, regulatoryFine } from './management'
import { resolveEvent, rollEvent } from './eventRules'
import { describeEvent } from './eventView'
import { goalRewardFor, revenueShare } from './events'
import { TRAITS } from './crew'
import { catalogEntry, closeMonth, createPortfolio, goalsFor, newClient, startMonth, upgradeStatus, validatePortfolio, type Employee, type Portfolio } from './portfolio'
import { atPrices } from './testing/atPrices'

const seed = 42
const person = (over: Partial<Employee> = {}): Employee => ({
  id: 'e1', name: 'Ayşe Koç', archetype: 'steady', born: -300, capacity: 180, salary: grossSalary(2), tenure: 14, trainings: 0, trait: 'steady', morale: 70, level: 2,
  gear: { computer: 'new', pieces: {} }, ...over,
})
const office = (month: number, employees: Employee[] = [person()]): Portfolio =>
  atPrices({ ...createPortfolio(seed, 2, 0), level: 2, employees, history: [{ ...closeMonth(createPortfolio(seed, 2, 0), month - 1, 0).report, month: month - 1 }] }, month)

describe('minimum wage and the January raise', () => {
  it('the minimum wage tracks the price index and only moves in January', () => {
    expect(minimumWage(priceIndex(seed, 12))).toBe(MINIMUM_WAGE)
    expect(minimumWage(priceIndex(seed, 13))).toBe(priced(MINIMUM_WAGE, Math.round(INDEX_BASE * (100 + inflationPercent(seed, 1)) / 100)))
  })

  it('raises a salary by the year’s inflation, keeps it inside the new band and undoes the interim raise first', () => {
    const band = salaryBand(2, 0, minimumWage(13_000))
    expect(januarySalary(band.min / 1.3, band, 10_000, 13_000)).toBe(band.min)
    expect(januarySalary(10_000_000, band, 10_000, 13_000)).toBe(13_000_000)
    expect(januarySalary(band.max, band, 10_000, 13_000)).toBe(band.max)
    expect(januarySalary(11_500_000, band, 10_000, 13_000, 15)).toBe(13_000_000)
  })

  it('startMonth applies the raise to every employee in January only, and the save stays valid', () => {
    const pf = office(12)
    const before = pf.employees[0].salary
    expect(startMonth(pf, 12, 0).portfolio.employees[0].salary).toBe(before)
    const january = startMonth(pf, 13, 0).portfolio
    const raised = january.employees[0].salary
    expect(raised).toBe(Math.round(before * priceIndex(seed, 13) / priceIndex(seed, 12)))
    expect(raised).toBeGreaterThanOrEqual(salaryBand(2, 0, minimumWage(priceIndex(seed, 13))).min)
    expect(validatePortfolio(january, 13).ok).toBe(true)
    expect(validatePortfolio(pf, 13).ok).toBe(false) // last year's pay is below this year's minimum
  })
})

describe('corporate tax', () => {
  it('takes 22% of a profitable month from the second floor on, never in the garage or on a loss', () => {
    expect(CORPORATE_TAX_PERCENT).toBe(22)
    expect(corporateTax(1, 10_000_000)).toBe(0)
    expect(corporateTax(2, 10_000_000)).toBe(2_200_000)
    expect(corporateTax(5, -1)).toBe(0)
    expect(corporateTax(3, 0)).toBe(0)
  })

  it('is booked in the month report after expenses, and the validator checks it', () => {
    const pf = { ...office(5), clients: [{ ...newClient(catalogEntry('mavi-firin')!, 2), remaining: 0 }] }
    const { report } = closeMonth(pf, 5, 50_000_000)
    const profit = report.net + report.tax
    expect(report.tax).toBe(corporateTax(2, profit))
    expect(validatePortfolio({ ...pf, history: [report] }, 6).ok).toBe(true)
    expect(validatePortfolio({ ...pf, history: [{ ...report, tax: report.tax + 100, net: report.net - 100, endingCash: report.endingCash - 100 }] }, 6).ok).toBe(false)
    const garage = closeMonth({ ...createPortfolio(seed, 2, 0) }, 3, 0).report
    expect(garage.tax).toBe(0)
  })
})

describe('severance', () => {
  it('owes nothing in the first year, then one gross salary per year worked, pro rata by month', () => {
    expect(severancePay(10_000_000, 11)).toBe(0)
    expect(severancePay(10_000_000, 12)).toBe(10_000_000)
    expect(severancePay(10_000_000, 18)).toBe(15_000_000)
    expect(severancePay(10_000_000, 60)).toBe(50_000_000)
  })
})

describe('annual leave', () => {
  it('gives 14 days to people with a full year, as one week in the planned summer month and one in the next', () => {
    expect(LEAVE_WORK_SHARE).toBe(0.75)
    expect(earnsLeave(LEAVE_MIN_TENURE - 1)).toBe(false)
    expect(earnsLeave(LEAVE_MIN_TENURE)).toBe(true)
    const pf = office(6, [person({ id: 'old', tenure: 11 }), person({ id: 'new', name: 'Can Er', tenure: 10 })])
    const june = startMonth(pf, 6, 0).portfolio
    expect(june.employees.find((e) => e.id === 'old')!.leave).toEqual({ month: 8, active: false })
    expect(june.employees.find((e) => e.id === 'new')!.leave).toBeUndefined()
    const august = startMonth({ ...june, history: [{ ...june.history[0], month: 7 }] }, 8, 0).portfolio
    expect(august.employees.find((e) => e.id === 'old')!.leave).toEqual({ month: 8, active: true })
    const september = startMonth({ ...august, history: [{ ...august.history[0], month: 8 }] }, 9, 0).portfolio
    expect(september.employees.find((e) => e.id === 'old')!.leave).toEqual({ month: 8, active: true })
    const october = startMonth({ ...september, history: [{ ...september.history[0], month: 9 }] }, 10, 0).portfolio
    expect(october.employees.find((e) => e.id === 'old')!.leave).toBeUndefined()
  })
})

describe('July interim raise', () => {
  const hot = Array.from({ length: 200 }, (_, i) => i).find((s) => inflationPercent(s, 1) >= INTERIM_RAISE_INFLATION)!
  it('comes in July of a high-inflation year and offers half the year’s inflation', () => {
    expect(interimRaiseDue(hot, 7)).toBe(true)
    expect(interimRaiseDue(hot, 6)).toBe(false)
    expect(interimRaisePercent(hot, 7)).toBe(Math.round(inflationPercent(hot, yearOf(7)) / 2))
  })

  it('raises everyone now and the January raise takes it into account; waiting costs morale', () => {
    const pf = { ...office(7), seed: hot }
    const event = rollEvent(pf, 7, 1)!
    expect(event).toMatchObject({ id: 'interim', amount: interimRaisePercent(hot, 7) })
    expect(describeEvent(event, pf).choices).toHaveLength(2)
    expect(validatePortfolio({ ...pf, event }, 7).ok).toBe(true)
    const given = resolveEvent({ ...pf, event }, 'a', 7)!.portfolio
    const band = salaryBand(2, TRAITS.steady.salaryPercent, minimumWage(priceIndex(hot, 7)))
    expect(given.employees[0].salary).toBe(interimSalary(pf.employees[0].salary, band, event.amount))
    expect(given.interim).toBe(event.amount)
    expect(rollEvent({ ...given, eventsThisMonth: 0 }, 7, 1)?.id).not.toBe('interim')
    const january = startMonth(given, 13, 0).portfolio
    expect(january.interim).toBeUndefined()
    expect(january.employees[0].salary).toBe(startMonth({ ...pf, history: given.history }, 13, 0).portfolio.employees[0].salary)
    const waited = resolveEvent({ ...pf, event }, 'b', 7)!.portfolio
    expect(waited.employees[0].morale).toBeLessThan(pf.employees[0].morale)
  })
})

describe('nominal thresholds follow the index', () => {
  it('move terms, rewards, premiums and fines are first-year amounts at this year’s prices', () => {
    const index = priceIndex(seed, 30)
    expect(revenueShare(3, 100, index)).toBe(Math.round(276_000_000 * index / INDEX_BASE * 100 / 1_000_000) * 100)
    expect(goalsFor(seed, 30, 3, 0, 2).every((goal) => goal.reward === goalRewardFor(2, goal.id, index))).toBe(true)
    expect(insurancePremium(2, index)).toBe(2 * priced(25_000, index))
    expect(regulatoryFine(0, index)).toBe(priced(1_000_000, index))
    const pf = office(30)
    const spec = upgradeStatus(pf, 0).spec!
    expect(spec.terms.cash).toBe(priced(OFFICES[3].terms.cash, index))
    expect(spec.moveCost).toBe(priced(OFFICES[3].moveCost, goodsIndex(seed, 30)))
    expect(spec.terms.reputation).toBe(OFFICES[3].terms.reputation)
  })
})
