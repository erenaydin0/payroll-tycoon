/**
 * Restructuring (konkordato) instead of bankruptcy: months flow while the player is away, so the game never ends.
 * After three red month closes in a row the negative cash becomes a restructuring debt paid back in monthly
 * instalments at the month close; reputation drops, the lowest-margin client and the latest hire leave.
 * With credit (E4, creditRules.ts) a close is red when it ended beyond the overdraft limit or missed a loan
 * instalment: the overdraft absorbs a shortfall first, missed instalments cost score, and the restructuring comes
 * last and folds every loan and the overdraft into its debt.
 */
import { severancePay } from '../economy'
import { hasExactKeys, hasKeys, isInt, isPlainObject } from '../guards'
import { clampReputation } from '../shop'
import { pruneBoard } from './board'
import { clientFee, clientWorkload } from './catalog'
import type { Portfolio, PortfolioReport } from './model'
import { activePrepayment } from './prepayment'
import { SCORE, clampScore, creditOf, distressed, loanDebt } from './creditRules'

export const RESTRUCTURE_AFTER = 3 // red month closes in a row
export const RESTRUCTURE_FROM_MONTH = 7 // the first months are a learning phase
export const RESTRUCTURE_MONTHS = 24 // instalments
export const RESTRUCTURE_REPUTATION = 15

export interface Restructuring {
  month: number // the month close that triggered the latest restructuring: red closes up to it no longer count
  count: number // restructurings so far
  debt: number // still owed (kuruş)
  instalment: number // paid at every month close until the debt is gone
}

/** What the player is told once: shown as a notice until acknowledged. */
export interface RestructureNotice {
  month: number // the month that starts under restructuring
  debt: number
  loans?: number // loan balances folded into the debt (E4)
  instalment: number
  clientId: string | null
  employeeName: string | null
}

/** Red (distressed) month closes in a row at the end of the history, not counting those before the latest restructuring. */
export function redMonths(pf: { history: readonly Pick<PortfolioReport, 'month' | 'endingCash' | 'credit'>[]; restructuring?: Pick<Restructuring, 'month'> }): number {
  const after = pf.restructuring?.month ?? 0
  let n = 0
  for (let i = pf.history.length - 1; i >= 0; i -= 1) {
    const report = pf.history[i]
    if (!distressed(report) || report.month < RESTRUCTURE_FROM_MONTH || report.month <= after) break
    n += 1
  }
  return n
}

export function restructuringDue(pf: Parameters<typeof redMonths>[0]): boolean {
  return redMonths(pf) >= RESTRUCTURE_AFTER
}

/** The instalment the next month close pays (never more than what is left). */
export function debtPayment(pf: Pick<Portfolio, 'restructuring'>): number {
  const r = pf.restructuring
  return r ? Math.min(r.debt, r.instalment) : 0
}

/** After a close: the paid instalment comes off the debt. */
export function afterDebtPayment(r: Restructuring | undefined, paid: number): Restructuring | undefined {
  return r && paid > 0 ? { ...r, debt: r.debt - paid } : r
}

/** Fee per unit of work: the lowest is the contract that earns the least for the team's time. */
const margin = (client: Portfolio['clients'][number]) => clientFee(client) / Math.max(1, clientWorkload(client))

/**
 * Restructure at the start of `month` (after startMonth): returns the portfolio, the cash (never below zero:
 * the deficit moves into the debt) and the notice.
 */
export function restructure(pf: Portfolio, month: number, cash: number): { portfolio: Portfolio; cash: number; notice: RestructureNotice } {
  const client = [...pf.clients].filter((c) => !activePrepayment(pf, c.id))
    .sort((a, b) => margin(a) - margin(b) || clientFee(a) - clientFee(b))[0]
  const hire = pf.employees[pf.employees.length - 1]
  const severance = hire ? severancePay(hire.salary, hire.tenure) : 0
  // Every loan joins the debt; the overdraft is the negative cash. The building stays the company's.
  const loans = loanDebt(pf)
  const debt = (pf.restructuring?.debt ?? 0) + Math.max(0, -cash) + severance + loans
  const instalment = Math.ceil(debt / RESTRUCTURE_MONTHS)
  const credit = creditOf(pf)
  const portfolio = pruneBoard({
    ...pf,
    clients: client ? pf.clients.filter((c) => c.id !== client.id) : pf.clients,
    employees: hire ? pf.employees.slice(0, -1) : pf.employees,
    otherDepartures: client ? [...(pf.otherDepartures ?? []), client.id] : pf.otherDepartures,
    reputation: clampReputation(pf.reputation - RESTRUCTURE_REPUTATION),
    restructuring: { month: month - 1, count: (pf.restructuring?.count ?? 0) + 1, debt, instalment },
    credit: { ...credit, score: clampScore(credit.score + SCORE.restructure), loans: [] },
  })
  return {
    portfolio,
    cash: Math.max(0, cash),
    notice: { month, debt, instalment, clientId: client?.id ?? null, employeeName: hire?.name ?? null, ...(loans > 0 && { loans }) },
  }
}

export function isValidRestructuring(value: unknown, month: number): value is Restructuring {
  return isPlainObject(value) && hasExactKeys(value, ['month', 'count', 'debt', 'instalment']) &&
    isInt(value.month) && value.month >= 1 && value.month <= month &&
    isInt(value.count) && value.count >= 1 && isInt(value.debt) && value.debt >= 0 &&
    isInt(value.instalment) && value.instalment >= 0
}

export function isValidRestructureNotice(value: unknown): value is RestructureNotice {
  return isPlainObject(value) && hasKeys(value, ['month', 'debt', 'instalment', 'clientId', 'employeeName'], ['loans']) &&
    (value.loans === undefined || (isInt(value.loans) && value.loans > 0)) &&
    isInt(value.month) && value.month >= 1 && isInt(value.debt) && value.debt >= 0 && isInt(value.instalment) && value.instalment >= 0 &&
    (value.clientId === null || typeof value.clientId === 'string') &&
    (value.employeeName === null || (typeof value.employeeName === 'string' && value.employeeName.length > 0))
}
