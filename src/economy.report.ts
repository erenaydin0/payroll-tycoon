/**
 * Economy trace for docs/MOBIL_GECIS.md: month-by-month cash, income, costs, margin and payroll count
 * of the bots over 180 months, plus how many real days each office takes when months flow on their own
 * (MONTH_HOURS: one game month lasts this many real hours on each floor), and a hand model of the planned
 * economy that shows in which game month and on which real day each floor is reached (PLANNED_FLOORS).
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
    const all = seeds.map((seed) => trace(policy, seed, 180))
    say(`== ${name} (${seeds.length} seeds)`)
    for (const m of [3, 6, 12, 18, 24, 36, 51, 60, 84, 96, 120, 180]) {
      const rows = all.map((t) => t[m - 1]).filter(Boolean)
      const med = (f: (r: Row) => number) => median(rows.map(f))
      const tl = (k: number) => Math.round(k / 100)
      const margin = median(rows.filter((r) => r.income > 0).map((r) => Math.round((100 * r.net) / r.income)))
      say(`m${String(m).padStart(3)} n${rows.length} cash ${tl(med((r) => r.cash))}  income ${tl(med((r) => r.income))}  exp ${tl(med((r) => r.expenses))} (rent ${tl(med((r) => r.rent))} founder ${tl(med((r) => r.founder))} salary ${tl(med((r) => r.salary))})  net ${tl(med((r) => r.net))}  margin ${margin}%  payrolls ${med((r) => r.payrolls)}  level ${med((r) => r.level)}  staff ${med((r) => r.staff)}  clients ${med((r) => r.clients)}  rep ${med((r) => r.rep)}  L4+ ${rows.filter((r) => r.level >= 4).length}`)
    }
    // Months flowing on their own: one game month lasts MONTH_HOURS real hours on each floor.
    const days = (t: Row[], level: number) => { let h = 0; for (const [i, r] of t.entries()) { if (r.level >= level) return h / 24; h += monthHours(i, r.level) } return -1 }
    for (const l of [2, 3, 4, 5]) {
      const reached = all.map((t) => days(t, l)).filter((d) => d >= 0)
      say(`real time: level ${l} reached by ${reached.length}/${all.length}, median day ${reached.length ? median(reached).toFixed(1) : '-'}`)
    }
    say(`real time: 180 months take median ${median(all.map((t) => t.reduce((n, r, i) => n + monthHours(i, r.level), 0) / 24)).toFixed(0)} days`)
  }
}, 900_000)

/** Real hours one game month lasts on each floor (the proposal in docs/MOBIL_GECIS.md): one hour everywhere. */
const MONTH_HOURS: Record<number, number> = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }
/** The first three months are short so a new player sees month ends in the first session: 3, 5 and 10 minutes. */
const FIRST_MONTHS_HOURS = [3 / 60, 5 / 60, 10 / 60]
const monthHours = (index: number, level: number) => FIRST_MONTHS_HOURS[index] ?? MONTH_HOURS[level]

/**
 * The planned economy of docs/MOBIL_GECIS.md (sections 4.6 and 4.9), in TL at 2026 prices: amounts are indexed to the
 * minimum wage, so inflation does not change the pace. The floor fills with clients (gain sb a month, 1,5 % churn),
 * people are hired as work grows (a new 30.000 TL laptop each; the other gear pieces are optional), profit is taxed 22 % from floor 2, and the next floor opens once
 * work and cash reach the gate; the move cost is then paid.
 */
type PlannedFloor = { cap: number; people: number; rent: number; other: number; salary: number; gain: number; price: number; gate?: { sb: number; cash: number; move: number } }
const PLANNED_FLOORS: Record<number, PlannedFloor> = {
  1: { cap: 120, people: 0, rent: 3_000, other: 30_500, salary: 0, gain: 12, price: 550, gate: { sb: 100, cash: 250_000, move: 150_000 } },
  2: { cap: 1_230, people: 5, rent: 40_000, other: 70_000, salary: 70_777, gain: 60, price: 500, gate: { sb: 1_200, cash: 4_000_000, move: 1_500_000 } },
  3: { cap: 5_520, people: 20, rent: 300_000, other: 180_000, salary: 81_000, gain: 300, price: 500, gate: { sb: 5_000, cash: 25_000_000, move: 8_000_000 } },
  4: { cap: 17_820, people: 60, rent: 1_680_000, other: 754_375, salary: 88_333, gain: 1_000, price: 500, gate: { sb: 15_000, cash: 120_000_000, move: 30_000_000 } },
  5: { cap: 79_200, people: 200, rent: 6_000_000, other: 1_150_000, salary: 88_250, gain: 4_000, price: 500 },
}
const FOUNDER_SB = 120

/** Game month in which each floor is reached under the planned economy. */
export function plannedArrivals(): Record<number, number> {
  let floor = 1
  let sb = 0
  let cash = 50_000
  let people = 0
  const arrive: Record<number, number> = { 1: 0 }
  for (let month = 1; month <= 600 && floor < 5; month += 1) {
    const f = PLANNED_FLOORS[floor]
    const perPerson = f.people ? f.cap / f.people : 0
    sb = Math.min(sb * 0.985 + f.gain, f.cap + (floor > 1 ? FOUNDER_SB : 0))
    const need = floor === 1 ? 0 : Math.min(f.people, Math.ceil(Math.max(0, sb - FOUNDER_SB) / perPerson))
    if (need > people) { cash -= (need - people) * 30_000; people = need }
    const capacity = floor === 1 ? f.cap : FOUNDER_SB + people * perPerson
    let profit = Math.min(sb, capacity) * f.price - f.rent - f.other - people * f.salary
    if (floor >= 2 && profit > 0) profit *= 0.78
    cash += profit
    if (f.gate && sb >= f.gate.sb && cash >= f.gate.cash) { cash -= f.gate.move; floor += 1; arrive[floor] = month }
  }
  return arrive
}

it('planned economy pace (informational)', () => {
  const arrive = plannedArrivals()
  // Real days, given how many game months a player lets flow a day (the 12-hour offline cap included).
  const day = (month: number, perDay: number) => (FIRST_MONTHS_HOURS.reduce((a, b) => a + b, 0) + Math.max(0, month - FIRST_MONTHS_HOURS.length)) / perDay
  for (const level of [2, 3, 4, 5]) {
    const m = arrive[level]
    say(`planned: floor ${level} in game month ${m ?? '-'}` + (m ? `, real day ${[24, 18, 12].map((p) => day(m, p).toFixed(1)).join(' / ')} (24 / 18 / 12 months a day)` : ''))
  }
})
