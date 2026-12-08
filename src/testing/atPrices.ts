/**
 * Test helper: tests often build a save for a later month by hand. Salaries and asking pay follow the minimum wage
 * of the game year, so a hand-made later save first brings its people to that year's pay (as the January raises
 * and the monthly candidate refresh would have done in play).
 */
import { wagePercentOf } from '../portfolio/card'
import { minimumWage, salaryBand } from '../economy'
import { priceIndex } from '../inflation'
import { candidatesFor, type Portfolio } from '../portfolio'

export function atPrices<T extends Portfolio>(pf: T, month: number): T {
  const wage = minimumWage(priceIndex(pf.seed, month))
  return {
    ...pf,
    employees: pf.employees.map((e) => {
      const band = salaryBand(e.level, wagePercentOf(e), wage)
      return { ...e, salary: Math.min(band.max, Math.max(band.min, e.salary)) }
    }),
    candidates: candidatesFor(pf.seed, month, pf.employees.map((e) => e.name)),
  }
}
