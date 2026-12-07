/**
 * What the company is worth: the cash plus one year of positive operating results at the recent run rate.
 * A pure selector for any screen or ranking that needs one number (the game has no ending to score).
 */
import type { Portfolio } from './portfolio/model'

/** Purchases (moves, gear, one-offs) are investments, so they are added back to the monthly result. */
export function companyValue(pf: Pick<Portfolio, 'history'>, cash: number): number {
  const annual = pf.history.reduce((sum, r) => sum + r.net + r.moveCost, 0) * 12 / Math.max(1, pf.history.length)
  return Math.max(0, Math.round(cash + Math.max(0, annual)))
}
