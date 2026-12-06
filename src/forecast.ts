import { FOUNDER_MONTHLY_EXPENSE, MONTHLY_RENT, type GameState } from './game'
import { insurancePremium } from './management'
import { activePrepayment, NO_PREPAYMENT_CASH, serviceFee } from './portfolio/prepayment'
import { FOUNDER_LIVING, RENT, indexed, salaryTotal } from './portfolio'
import { devLicence } from './dev'
import { branchResult } from './branch'

/**
 * This month's expected result, the same sum `closeMonth` books: client fees + event money + licence income
 * + branch result − rent, founder, salaries − one-off spending. Late payments, error penalties and goal
 * bonuses are not known yet and are left out.
 */
export function forecast(state: GameState) {
  const pf = state.portfolio
  const expected = pf ? pf.clients.reduce((sum, client) => sum + serviceFee(pf, client), 0) : 0
  const rent = pf ? indexed(RENT[pf.level], state.month) : MONTHLY_RENT
  const living = pf ? indexed(FOUNDER_LIVING, state.month) : FOUNDER_MONTHLY_EXPENSE
  const salaries = pf ? salaryTotal(pf) : 0
  const licence = pf ? devLicence(pf.dev) : 0
  const branch = pf?.branch ? branchResult(pf.branch, state.month).net : 0
  const premium = pf?.insured ? insurancePremium(pf.clients.length) : 0
  const fixed = rent + living + salaries + premium
  const net = pf ? expected + pf.eventNet + licence + branch - fixed - pf.oneOff : 0
  const { received, refunded } = pf?.prepaymentCash ?? NO_PREPAYMENT_CASH
  const applied = pf ? pf.clients.reduce((sum, client) => sum + (activePrepayment(pf, client.id) ? serviceFee(pf, client) : 0), 0) : 0
  const cashChange = net + received - refunded - applied
  return { expected, rent, living, salaries, licence, branch, premium, fixed, net, cashChange }
}
