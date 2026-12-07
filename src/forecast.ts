import { FOUNDER_DRAW, OFFICES, employerCost } from './economy'
import { FOUNDER_MONTHLY_EXPENSE, MONTHLY_RENT, type GameState } from './game'
import { insurancePremium } from './management'
import { activePrepayment, NO_PREPAYMENT_CASH, serviceFee } from './portfolio/prepayment'
import { brokenLaptops, indexed, licenceTotal, salaryTotal } from './portfolio'
import { devLicence, devMaintenance } from './dev'
import { COMPUTERS } from './shop'
import { branchResult } from './branch'

/**
 * This month's expected result, the same sum `closeMonth` books: client fees + event money + licence income
 * + branch result − rent, founder, employer payroll costs, software licences and upkeep − one-off spending. Late payments, error penalties and goal
 * bonuses are not known yet and are left out.
 */
export function forecast(state: GameState) {
  const pf = state.portfolio
  const expected = pf ? pf.clients.reduce((sum, client) => sum + serviceFee(pf, client), 0) : 0
  const rent = pf ? indexed(OFFICES[pf.level].rent, state.month) : MONTHLY_RENT
  const living = pf ? indexed(FOUNDER_DRAW[pf.level], state.month) : FOUNDER_MONTHLY_EXPENSE
  const salaries = pf ? salaryTotal(pf) : 0
  const licence = pf ? devLicence(pf.dev) : 0
  const branch = pf?.branch ? branchResult(pf.branch, state.month).net : 0
  const premium = pf?.insured ? insurancePremium(pf.clients.length) : 0
  const sgk = employerCost(salaries) - salaries
  const licences = pf ? licenceTotal(pf) : 0
  const repair = pf ? brokenLaptops(pf, state.month).length * COMPUTERS.used.repairCost : 0
  const maintenance = pf ? devMaintenance(pf.dev) : 0
  const fixed = rent + living + salaries + sgk + licences + premium + repair + maintenance
  const net = pf ? expected + pf.eventNet + licence + branch - fixed - pf.oneOff : 0
  const { received, refunded } = pf?.prepaymentCash ?? NO_PREPAYMENT_CASH
  const applied = pf ? pf.clients.reduce((sum, client) => sum + (activePrepayment(pf, client.id) ? serviceFee(pf, client) : 0), 0) : 0
  const cashChange = net + received - refunded - applied
  return { expected, rent, living, salaries, sgk, licences, repair, maintenance, licence, branch, premium, fixed, net, cashChange }
}
