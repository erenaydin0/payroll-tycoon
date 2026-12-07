import { FOUNDER_MONTHLY_EXPENSE, MONTHLY_RENT, type GameState } from './game/state'
import { debtPayment } from './portfolio/restructuring'
import { activePrepayment, NO_PREPAYMENT_CASH, serviceFee } from './portfolio/prepayment'
import { monthCosts } from './portfolio/costs'
import { devLicence } from './dev'
import { branchResult } from './branch'

/**
 * This month's expected result, the same sum `closeMonth` books: client fees + event money + licence income
 * + branch result − rent, founder, employer payroll costs, software licences and upkeep − one-off spending. Late payments, error penalties and goal
 * bonuses are not known yet and are left out.
 */
export function forecast(state: GameState) {
  const pf = state.portfolio
  const expected = pf ? pf.clients.reduce((sum, client) => sum + serviceFee(pf, client), 0) : 0
  const costs = pf ? monthCosts(pf, state.month) : null
  const rent = costs ? costs.rent : MONTHLY_RENT
  const living = costs ? costs.founder : FOUNDER_MONTHLY_EXPENSE
  const salaries = costs?.salary ?? 0
  const licence = pf ? devLicence(pf.dev) : 0
  const branch = pf?.branch ? branchResult(pf.branch, state.month).net : 0
  const premium = costs?.premium ?? 0
  const sgk = costs?.sgk ?? 0
  const licences = costs?.licences ?? 0
  const repair = costs?.repair ?? 0
  const maintenance = costs?.maintenance ?? 0
  const fixed = costs ? costs.total : rent + living
  const net = pf ? expected + pf.eventNet + licence + branch - fixed - pf.oneOff : 0
  const { received, refunded } = pf?.prepaymentCash ?? NO_PREPAYMENT_CASH
  const applied = pf ? pf.clients.reduce((sum, client) => sum + (activePrepayment(pf, client.id) ? serviceFee(pf, client) : 0), 0) : 0
  // The restructuring instalment and the return-summary bonus move cash without being part of the result.
  const debt = pf ? debtPayment(pf) : 0
  const cashChange = net + received - refunded - applied - debt + (pf?.windfall ?? 0)
  return { expected, rent, living, salaries, sgk, licences, repair, maintenance, licence, branch, premium, fixed, net, debt, cashChange }
}

/** Cash expected after this month's close (fees still to come in, costs still to go out). */
export function projectedCash(state: GameState): number {
  return state.monthStartingCash + forecast(state).cashChange
}
