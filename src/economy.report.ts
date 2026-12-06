/**
 * Economy trace for docs/MOBIL_GECIS.md: month-by-month cash, income, costs, margin and payroll count
 * of the bots over 120 months, plus the waiting time a "10 s per payroll" timed month would add.
 * Runs with `npm run balance`.
 */
import { it } from 'vitest'
import { createInitialState, gameReducer, type GameAction, type GameState } from './game'
import { createPortfolio, isBankrupt } from './portfolio'
import { pendingRenewals, renewalOffer } from './portfolio/renewal'
import { median, policies, say, withLate, type Policy } from './balanceBot'

const run = (s: GameState, ...a: GameAction[]) => a.reduce((x, y) => gameReducer(x, y), s)
const week = (s: GameState): GameState => {
  let r = s.portfolio?.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s
  const pf = r.portfolio
  if (pf) for (const c of pendingRenewals(pf, r.month)) r = gameReducer(r, { type: 'RENEW_CONTRACT', clientId: c.id, choice: renewalOffer(pf, c).rival ? 'match' : 'keep' })
  return gameReducer(r, { type: 'WORK_WEEK' })
}
type Row = { cash: number; income: number; expenses: number; net: number; payrolls: number; level: number; staff: number; clients: number; salary: number; rent: number; founder: number; rep: number }
function trace(policy: Policy, seed: number, months: number): Row[] {
  let s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  s = { ...s, portfolio: createPortfolio(seed, s.month, s.cash) }
  const rows: Row[] = []
  for (let m = 0; m < months; m += 1) {
    if (isBankrupt(s.portfolio!)) break
    s = run(s, ...policy(s))
    for (let w = 0; w < 4; w += 1) s = week(s)
    s = run(s, { type: 'NEXT_MONTH' })
    const pf = s.portfolio!
    const r = pf.history[pf.history.length - 1]
    rows.push({ cash: s.cash, income: r.income, expenses: r.expenses, net: r.net, payrolls: r.lines.reduce((n, l) => n + l.payrolls, 0), level: pf.level, staff: pf.employees.length, clients: r.lines.length, salary: r.salary, rent: r.rent, founder: r.founder, rep: pf.reputation })
  }
  return rows
}
it('economy trace (informational)', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i * 37 + 5)
  for (const [name, policy] of [['managed', policies.managed], ['withLate', withLate]] as const) {
    const all = seeds.map((seed) => trace(policy, seed, 120))
    say(`== ${name} (${seeds.length} seeds)`)
    for (const m of [3, 6, 12, 18, 24, 36, 51, 60, 84, 96, 120]) {
      const rows = all.map((t) => t[m - 1]).filter(Boolean)
      const med = (f: (r: Row) => number) => median(rows.map(f))
      const tl = (k: number) => Math.round(k / 100)
      const margin = median(rows.filter((r) => r.income > 0).map((r) => Math.round((100 * r.net) / r.income)))
      say(`m${String(m).padStart(3)} n${rows.length} cash ${tl(med((r) => r.cash))}  income ${tl(med((r) => r.income))}  exp ${tl(med((r) => r.expenses))} (rent ${tl(med((r) => r.rent))} founder ${tl(med((r) => r.founder))} salary ${tl(med((r) => r.salary))})  net ${tl(med((r) => r.net))}  margin ${margin}%  payrolls ${med((r) => r.payrolls)}  level ${med((r) => r.level)}  staff ${med((r) => r.staff)}  clients ${med((r) => r.clients)}  rep ${med((r) => r.rep)}  L4+ ${rows.filter((r) => r.level >= 4).length}`)
    }
    // real-time proposal: 10 s per payroll, from level 2 on (level 1 also counted separately)
    const hours = all.map((t) => t.reduce((n, r) => n + r.payrolls * 10, 0) / 3600)
    const fromL2 = all.map((t) => t.filter((r) => r.level >= 2).reduce((n, r) => n + r.payrolls * 10, 0) / 3600)
    // proposed flow: level 1 instant, then 3 s per payroll with a per-floor ceiling
    const CAP: Record<number, number> = { 1: 0, 2: 180, 3: 300, 4: 420, 5: 600 }
    const proposed = all.map((t) => t.reduce((n, r) => n + Math.min(CAP[r.level], r.payrolls * 3), 0) / 3600)
    say(`proposed (L1 instant, 3 s/payroll, cap 3/5/7/10 min): total hours med ${median(proposed).toFixed(1)}  max ${Math.max(...proposed).toFixed(1)}`)
    say(`10s/payroll over 120 months: total hours med ${median(hours).toFixed(1)}  (level>=2 only ${median(fromL2).toFixed(1)})`)
  }
}, 900_000)
