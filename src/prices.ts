/**
 * The price list: what every purchase costs in a given game month. Reducer actions charge these amounts and screens
 * show the same amounts, so a label can never disagree with the charge. Amounts in the catalogues are first-year
 * prices; equipment, decor and perks follow the quarterly goods index, services follow the yearly price index.
 */
import { BRANCH_COST, CITIES, PROBLEMS, managerSalary, type CityId, type Manager } from './branch'
import { TEA_PLANS, internPay } from './crew'
import { MODULES, PROGRAM_COST, devSalary, type Dev, type ModuleId } from './dev'
import { gokselSalary, grossSalary, minimumWage, officeAt, revenueShare, tekinSalary } from './economy'
import { goodsIndex, priceIndex, priced } from './inflation'
import { lateItem, type LateItem } from './lateGame'
import type { OfficeLevel, Portfolio } from './portfolio/model'
import { licencePerSeat } from './portfolio/capacity'
import { buildingFee, buildingValue, downPayment } from './portfolio/creditRules'
import { COMPUTERS, DECOR, HAPPY_HOUR_COST, PERKS, PIECES, completeCost, founderCourseCost, missingGear, trainingCost, type ComputerId, type DecorId, type PerkId, type PieceId } from './shop'

type Priced = Pick<Portfolio, 'seed'>

/** A first-year goods amount (equipment, decor, perks) at this month's goods prices. */
export const goodsPrice = (pf: Priced, month: number, amount: number): number => priced(amount, goodsIndex(pf.seed, month))
/** A first-year service amount (events, courses, projects) at this year's prices. */
export const servicePrice = (pf: Priced, month: number, amount: number): number => priced(amount, priceIndex(pf.seed, month))
/** This year's gross minimum wage. */
export const wageAt = (pf: Priced, month: number): number => minimumWage(priceIndex(pf.seed, month))

export const perkPrice = (pf: Priced, month: number, id: PerkId): number => goodsPrice(pf, month, PERKS[id].cost)
export const piecePrice = (pf: Priced, month: number, id: PieceId): number => goodsPrice(pf, month, PIECES[id].cost)
export const computerPrice = (pf: Priced, month: number, id: ComputerId): number => goodsPrice(pf, month, COMPUTERS[id].cost)
export const decorPrice = (pf: Priced, month: number, id: DecorId): number => goodsPrice(pf, month, DECOR[id].cost)
/** Laptops bought with a hire: one per person. */
export const hirePrice = (pf: Priced, month: number, computer: ComputerId, count = 1): number => computerPrice(pf, month, computer) * count
/** Missing items bought together, with the bundle discount. */
export const completeGearPrice = (pf: Priced, month: number, items: ReturnType<typeof missingGear>): number => completeCost(items, goodsIndex(pf.seed, month))

/** A late-game item: fixed services at this year's prices; reputation investments as a share of the floor's turnover. */
export const latePrice = (pf: Pick<Portfolio, 'seed' | 'level'>, month: number, item: LateItem | string): number => {
  const spec = typeof item === 'string' ? lateItem(item) : item
  if (!spec) return 0
  return spec.share !== undefined ? revenueShare(pf.level, spec.share, priceIndex(pf.seed, month)) : servicePrice(pf, month, spec.cost)
}
export const teaPrice = (pf: Priced, month: number, level: number): number => servicePrice(pf, month, TEA_PLANS[level].cost)
export const happyHourPrice = (pf: Priced, month: number): number => servicePrice(pf, month, HAPPY_HOUR_COST)
/** The founder's next course, or an employee's (a share of their own pay, which already follows the wage). */
export const founderCoursePrice = (pf: Pick<Portfolio, 'seed' | 'founderTrainings'>, month: number): number => founderCourseCost(pf.founderTrainings, priceIndex(pf.seed, month))
export const employeeCoursePrice = (employee: { salary: number; trainings: number }): number => trainingCost(employee.salary, employee.trainings)

export const programPrice = (pf: Priced, month: number): number => servicePrice(pf, month, PROGRAM_COST)
export const modulePrice = (pf: Priced, month: number, id: ModuleId): number => servicePrice(pf, month, MODULES[id].cost)
export const branchPrice = (pf: Priced, month: number): number => servicePrice(pf, month, BRANCH_COST)
export const branchProblemPrice = (pf: Priced, month: number, problem: keyof typeof PROBLEMS): number => servicePrice(pf, month, PROBLEMS[problem].cost)

/** A floor's monthly rent this year. */
export const officeRent = (pf: Priced, month: number, level: OfficeLevel): number => officeAt(level, priceIndex(pf.seed, month), goodsIndex(pf.seed, month)).rent
/** Moving to the next floor: the one-off move bill at this month's goods prices. */
export const movePrice = (pf: Priced, month: number, level: OfficeLevel): number => officeAt(level, priceIndex(pf.seed, month), goodsIndex(pf.seed, month)).moveCost
/** The cash a building purchase takes now (E4): the down payment with an investment loan, or the whole price, plus the deed fee. */
export const buildingCashPrice = (pf: Priced, month: number, level: 4 | 5, financing: 'loan' | 'cash'): number => {
  const price = buildingValue(pf.seed, month, level)
  return (financing === 'loan' ? downPayment(price) : price) + buildingFee(price)
}

/** Monthly pay shown on hiring screens. */
export const devPay = (pf: Priced, month: number, dev: Pick<Dev, 'level'>): number => devSalary(dev, wageAt(pf, month))
export const managerPay = (pf: Priced, month: number, manager: Pick<Manager, 'level'>): number => managerSalary(manager, wageAt(pf, month))
export const tekinPay = (pf: Priced, month: number): number => tekinSalary(priceIndex(pf.seed, month))
/** Base gross pay of a title before trait differences, at this year's wage. */
export const titlePay = (pf: Priced, month: number, level: number): number => grossSalary(level, 0, wageAt(pf, month))
export const gokselPay = (pf: Priced, month: number): number => gokselSalary(priceIndex(pf.seed, month))
export const internMonthlyPay = (pf: Priced, month: number): number => internPay(wageAt(pf, month))
/** A branch city's fee per client and monthly rent at this year's prices, as the month report books them. */
export const cityTerms = (pf: Priced, month: number, city: CityId): { fee: number; rent: number } => ({
  fee: servicePrice(pf, month, CITIES[city].fee),
  rent: servicePrice(pf, month, CITIES[city].rent),
})
/** A used laptop's repair bill when it breaks down, as the month's costs book it. */
export const repairPrice = (pf: Priced, month: number): number => goodsPrice(pf, month, COMPUTERS.used.repairCost)
/** What the Basit Bordro Programı subscription adds to each seat's monthly licence. */
export const programLicencePrice = (pf: Priced, month: number): number => {
  const index = priceIndex(pf.seed, month)
  return licencePerSeat(true, false, index) - licencePerSeat(false, false, index)
}
