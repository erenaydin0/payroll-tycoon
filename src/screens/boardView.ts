import { activeAssignments, type Portfolio } from '../portfolio'

/** Number of clients someone looks after, for the team card and the home hint. Apart from BoardSheet.tsx so the dock does not load the board. */
export function boardSummary(pf: Portfolio): { assigned: number; total: number } {
  return { assigned: activeAssignments(pf).size, total: pf.clients.length }
}
