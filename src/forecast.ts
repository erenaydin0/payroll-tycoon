import { taxPercentFor } from './portfolio/staff'
import { FOUNDER_MONTHLY_EXPENSE, MONTHLY_RENT, type GameState } from './game/state'
import { debtPayment } from './portfolio/restructuring'
import { activePrepayment, NO_PREPAYMENT_CASH, serviceFee } from './portfolio/prepayment'
import { monthCosts } from './portfolio/costs'
import { devLicence } from './dev'
import { branchResult } from './branch'
import { incentiveStatus, type IncentiveStatus } from './portfolio/incentives'
import { ownPayrollAtClose } from './portfolio/week'
import { depositInterest } from './bank'
import { corporateTax } from './economy'

/**
 * This month's expected result, the same sum `closeMonth` books: client fees + event money + licence income
 * + branch result − rent, founder, employer payroll costs, software licences and upkeep − one-off spending
 * + the state incentives (incentives.ts, with the cash and own payroll the remaining weeks are expected to leave).
 * Late payments, error penalties, goal bonuses and the SGK inspection are not known yet and are left out.
 * The deposit interest (fixed by the cash the month started with) and the corporate tax on the result are estimated
 * the way the close books them: `tax` is the estimated tax ("tahmini vergi"), `afterTax` the result after it.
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
  const benefits = costs?.benefits ?? 0 // yan haklar (E5), already in `fixed`
  const marketing = costs?.marketing ?? 0 // the marketing budget (E5), already in `fixed`
  const fixed = costs ? costs.total : rent + living
  const operating = pf ? expected + pf.eventNet + licence + branch - fixed - pf.oneOff : 0
  const { received, refunded } = pf?.prepaymentCash ?? NO_PREPAYMENT_CASH
  const applied = pf ? pf.clients.reduce((sum, client) => sum + (activePrepayment(pf, client.id) ? serviceFee(pf, client) : 0), 0) : 0
  // The restructuring instalment and the return-summary bonus move cash without being part of the result.
  const debt = pf ? debtPayment(pf) : 0
  // The deposit interest is fixed by the cash the month started with.
  const interest = pf ? depositInterest(pf.seed, state.month, state.monthStartingCash) : 0
  const flows = received - refunded - applied - debt + (pf?.windfall ?? 0)
  const incentives: IncentiveStatus | null = pf
    ? incentiveStatus(pf, state.month, { cashAtClose: state.monthStartingCash + operating + interest + flows, ownPayrollLeft: ownPayrollAtClose(pf) })
    : null
  const net = operating + (incentives?.net ?? 0)
  const profit = net + interest
  const tax = pf ? corporateTax(pf.level, profit, taxPercentFor(pf)) : 0
  const afterTax = profit - tax
  const cashChange = afterTax + flows
  return { interest, profit, tax, afterTax, expected, rent, living, salaries, sgk, licences, repair, maintenance, benefits, marketing, licence, branch, premium, fixed, incentives, net, debt, cashChange }
}

/** Cash expected after this month's close (fees still to come in, costs still to go out). */
const projected = new WeakMap<GameState, number>()
export function projectedCash(state: GameState): number {
  // Standing orders ask again and again for the same state while they look for something they can afford.
  let cash = projected.get(state)
  if (cash === undefined) {
    cash = state.monthStartingCash + forecast(state).cashChange
    projected.set(state, cash)
  }
  return cash
}
