/**
 * The month's running costs. This is the one cost formula: the month close, the forecast, the bots and the
 * rival firms all call it instead of adding the lines up themselves.
 */
import { advisorFee, hasStaff } from './staff'
import { FOUNDER_DRAW, OFFICES, employerCost } from '../economy'
import { devMaintenance } from '../dev'
import { insurancePremium } from '../management'
import { COMPUTERS } from '../shop'
import { brokenLaptops, licenceTotal, salaryTotal } from './capacity'
import { type OfficeLevel, type Portfolio } from './model'
import { goodsIndex, priceIndex, priced } from '../inflation'
import { benefitCost, billedBenefits, marketingPrice } from './spendingRules'
import { buildingUpkeep, ownedBuilding } from './creditRules'

/** Rent and the founder's draw for an office level at a price level (both step up once a year, in January). */
export function officeCosts(level: OfficeLevel, index: number): { rent: number; founder: number } {
  return { rent: priced(OFFICES[level].rent, index), founder: priced(FOUNDER_DRAW[level], index) }
}

export interface MonthCosts {
  rent: number
  founder: number
  salary: number // gross wages
  sgk: number // employer social security contributions
  licences: number
  maintenance: number // own program upkeep
  premium: number // liability insurance
  repair: number // used-laptop repairs
  repairs: string[] // names of the people whose used laptop broke
  benefits: number // team benefits: every benefit that runs this month, for every employee
  marketing: number // the marketing budget step in force
  upkeep: number // the owned building's upkeep (no rent then)
  total: number // every line above
}

type CostPortfolio = Pick<Portfolio, 'level' | 'employees' | 'seed' | 'history' | 'dev' | 'program' | 'tekir' | 'koksal' | 'intern' | 'secondIntern' | 'insured' | 'clients' | 'benefits' | 'monthUse' | 'marketing' | 'staff' | 'credit'>

/** Recurring costs of a month (one-off spending is booked separately in `oneOff`). `clientCount` is the number of insured contracts. */
export function monthCosts(pf: CostPortfolio, month: number, clientCount = pf.clients.length): MonthCosts {
  const index = priceIndex(pf.seed, month)
  const office = officeCosts(pf.level, index)
  const { founder } = office
  // An owned building pays no rent, only its upkeep.
  const rent = ownedBuilding(pf) ? 0 : office.rent
  const upkeep = buildingUpkeep(pf, month)
  const salary = salaryTotal(pf, index)
  const sgk = employerCost(salary) - salary
  // Nermin Hanım's fee is billed with the licences and services line (staff.ts).
  const licences = licenceTotal(pf, index) + advisorFee(pf, index)
  const maintenance = devMaintenance(pf.dev, index)
  const premium = pf.insured ? insurancePremium(clientCount, index) : 0
  const broken = brokenLaptops(pf, month)
  // Cem repairs the broken second-hand laptops for free (staff.ts).
  const repair = hasStaff(pf, 'cem') ? 0 : broken.length * priced(COMPUTERS.used.repairCost, goodsIndex(pf.seed, month))
  const benefits = benefitCost(billedBenefits(pf), pf.employees.length, index)
  const marketing = marketingPrice(pf.marketing ?? 0, pf.level, index)
  return { rent, founder, salary, sgk, licences, maintenance, premium, repair, repairs: broken.map((e) => e.name), benefits, marketing, upkeep,
    total: rent + founder + salary + sgk + licences + maintenance + premium + repair + benefits + marketing + upkeep }
}
