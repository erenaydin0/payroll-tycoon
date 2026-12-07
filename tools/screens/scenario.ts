/**
 * Builds realistic saves for the screenshot tool. Loaded in the browser through the Vite dev server
 * (`await import('/tools/screens/scenario.ts')`), so it uses the real game rules.
 */
import { createInitialState, gameReducer, type GameAction, type GameState } from '../../src/game'
import { policies } from '../../src/balanceBot'
import { pendingRenewals, renewalOffer } from '../../src/portfolio/renewal'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

/** The balance bot's managed player: hires by level, buys laptops, moves when the terms are met. */
const policy = (s: GameState): GameAction[] => policies.managed(s)

export type Stop = 'monthStart' | 'midMonth' | 'report'

/** Plays `months` months; `stop` says where inside the last month to leave the save. `seed` switches the random stream after the first month. */
export function scenario(months: number, stop: Stop = 'monthStart', seed?: number): GameState {
  let s = run(createInitialState(), { type: 'SET_PROFILE', companyName: 'Dataoffice', founderName: 'Eren', style: 'm', skin: 2 })
  // months = 0: a brand-new company that has not chosen its first client yet.
  if (months === 0) return s
  s = run(s, { type: 'ACCEPT_CLIENT' })
  if (seed !== undefined && s.portfolio) s = { ...s, portfolio: { ...s.portfolio, seed } }
  for (let m = 0; m < months; m += 1) {
    const last = m === months - 1
    if (s.portfolio?.event) s = run(s, { type: 'RESOLVE_EVENT', choice: 'a' })
    if (last && stop === 'monthStart') return s
    s = run(s, ...policy(s))
    for (let w = 0; w < 4; w += 1) {
      if (s.portfolio?.event) s = run(s, { type: 'RESOLVE_EVENT', choice: 'a' })
      const portfolio = s.portfolio
      if (portfolio) {
        for (const client of pendingRenewals(portfolio, s.month)) {
          s = run(s, { type: 'RENEW_CONTRACT', clientId: client.id, choice: renewalOffer(portfolio, client).rival ? 'match' : 'keep' })
        }
      }
      s = run(s, { type: 'WORK_WEEK' })
      if (last && stop === 'midMonth' && w === 1) return s
    }
    if (last) return s
    s = run(s, { type: 'NEXT_MONTH' })
  }
  return s
}

/** The ten-year finale screen: a healthy month-60 report relabelled as month 120. */
export function finaleFixture(): GameState {
  const s = scenario(60, 'report')
  const pf = s.portfolio!
  return { ...s, month: 120, portfolio: { ...pf, history: pf.history.map((r, i) => (i === pf.history.length - 1 ? { ...r, month: 120 } : r)) } }
}
