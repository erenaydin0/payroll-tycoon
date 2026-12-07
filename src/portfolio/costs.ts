/**
 * The month's running costs. This is the one cost formula: the month close, the forecast, the bots and the
 * rival firms all call it instead of adding the lines up themselves.
 */
import { FOUNDER_DRAW, OFFICES, employerCost } from '../economy'
import { devMaintenance } from '../dev'
import { insurancePremium } from '../management'
import { COMPUTERS } from '../shop'
import { brokenLaptops, licenceTotal, salaryTotal } from './capacity'
import { indexed, type OfficeLevel, type Portfolio } from './model'

/** Rent and the founder's draw for an office level in a given month. */
export function officeCosts(level: OfficeLevel, month: number): { rent: number; founder: number } {
  return { rent: indexed(OFFICES[level].rent, month), founder: indexed(FOUNDER_DRAW[level], month) }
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
  total: number // every line above
}

type CostPortfolio = Pick<Portfolio, 'level' | 'employees' | 'seed' | 'history' | 'dev' | 'program' | 'tekin' | 'goksel' | 'intern' | 'insured' | 'clients'>

/** Recurring costs of a month (one-off spending is booked separately in `oneOff`). `clientCount` is the number of insured contracts. */
export function monthCosts(pf: CostPortfolio, month: number, clientCount = pf.clients.length): MonthCosts {
  const { rent, founder } = officeCosts(pf.level, month)
  const salary = salaryTotal(pf)
  const sgk = employerCost(salary) - salary
  const licences = licenceTotal(pf)
  const maintenance = devMaintenance(pf.dev)
  const premium = pf.insured ? insurancePremium(clientCount) : 0
  const broken = brokenLaptops(pf, month)
  const repair = broken.length * COMPUTERS.used.repairCost
  return { rent, founder, salary, sgk, licences, maintenance, premium, repair, repairs: broken.map((e) => e.name),
    total: rent + founder + salary + sgk + licences + maintenance + premium + repair }
}
