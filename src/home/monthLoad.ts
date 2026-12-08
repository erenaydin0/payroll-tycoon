/**
 * The home screen's headline numbers (load, risk, goals holding). Kept apart from `PortfolioPanel.tsx` so the office's
 * first paint does not pull the month report and plan sheets into the main bundle (docs/dev/MOBIL.md, "Performans").
 */
import type { GameState } from '../game'
import type { PortfolioGoal } from '../events'
import { officeLoad } from '../loadView'
import { activePrepayment } from '../portfolio/prepayment'
import { BUSY_LOAD_PERCENT, capacityOutlook, errorRisk, loadBand, riskBand } from '../portfolio'

/** Headline numbers for the home screen chips. */
export function loadSummary(state: GameState) {
  const pf = state.portfolio!
  // Same figures as the office's "Bu ay" card: open work and the capacity still to come this month.
  const { capacityLeft: capacity, workLeft: workload } = capacityOutlook(pf)
  const percent = officeLoad(pf)
  const risk = errorRisk(pf)
  return { capacity, workload, percent, band: loadBand(percent), risk, riskBand: riskBand(risk) }
}

/** How many goals already hold (for the floating button). */
export function goalsHolding(state: GameState): { holding: number; total: number } {
  const pf = state.portfolio!
  const { percent } = loadSummary(state)
  return { holding: pf.goals.filter((goal) => goalLive(goal, pf, state.cash, percent) === 'ok').length, total: pf.goals.length }
}

/** Live status: ok = already holding, fail = already lost, wait = decided at month close. */
export function goalLive(goal: PortfolioGoal, pf: NonNullable<GameState['portfolio']>, cash: number, load: number): 'ok' | 'fail' | 'wait' {
  switch (goal.id) {
    case 'ontime': return pf.clients.some((c) => c.late) ? 'fail' : 'wait'
    case 'load': return load >= BUSY_LOAD_PERCENT && load <= 100 ? 'ok' : 'fail'
    case 'cash': return cash - (pf.prepaymentCash?.received ?? 0) + pf.clients.reduce((sum, client) => sum + (activePrepayment(pf, client.id) ? 0 : client.paid), 0) + pf.eventNet >= goal.target ? 'ok' : 'wait'
    case 'clients': return pf.clients.length >= goal.target ? 'ok' : 'wait'
    case 'noerror': return 'wait'
  }
}
