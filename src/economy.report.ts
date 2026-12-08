/** Reference margins and live progression under the rules used by the reducer. */
import { expect, it } from 'vitest'
import { playLong, quantile, reportSeeds, say, withDevs, withHabits } from './balanceBot'
import { CITIES, CITY_IDS, BRANCH_COST, branchResult, newBranch } from './branch'
import { MORALE_START, START_LEVEL } from './crew'
import { NO_DEV, PROGRAM_COST, PROGRAM_POINTS, advanceDev, devLicence, devMaintenance, devSalaryTotal, programDone } from './dev'
import { LEVEL_CAPACITY, LICENCE, OFFICES, SB_FEE, employerCost, grossSalary, minimumWage } from './economy'
import { priceIndex, priced } from './inflation'
import { monthCosts } from './portfolio/costs'
import { bulkCandidates, capacityOf, closeMonth, createPortfolio, licenceTotal, type Employee, type OfficeLevel } from './portfolio'
import { PIECE_IDS, paybackMonths, usedComputerPayback } from './shop'
import { RARITIES, RARITY_IDS, drawCard, wagePercentOf, type Rarity } from './portfolio/card'
import { errorRisk } from './portfolio/capacity'
import { ERROR_PENALTY_PERCENT } from './portfolio/model'
import { mulberry32 } from './portfolio/random'

const FLOORS = [1, 2, 3, 4, 5] as const
const TARGET_MARGINS = [44, 25, 24, 13, 37]
const TARGET_ARRIVALS = [0, 16, 60, 112, 235]
// Counts exclude the founder. These are example teams at the nominal desk limit in the plan.
const LEVEL_MIX: Record<OfficeLevel, readonly number[]> = {
  1: [],
  2: [1, 2, 1],
  3: [4, 10, 5],
  4: [7, 40, 12],
  5: [40, 129, 30],
}

function fullOffice(seed: number, level: OfficeLevel) {
  const month = 2 // reference prices, before the existing rent index and fee negotiations
  const pf = { ...createPortfolio(seed, month, 0), level, clients: [], goals: [], koksal: level >= 4, tekir: level === 2,
    program: level >= 2 && level < 5, dev: level === 5 ? { ...NO_DEV, started: true, points: PROGRAM_POINTS } : NO_DEV }
  const employees: Employee[] = []
  for (const [i, count] of LEVEL_MIX[level].entries()) {
    const hires = bulkCandidates({ ...pf, employees }, month, i + 1, count)
    for (const hire of hires) employees.push({ ...hire, level: i + 1, tenure: 0, trainings: 0, morale: MORALE_START, gear: { computer: 'new', pieces: {} } })
  }
  return { ...pf, employees }
}

const spread = (values: number[], digits = 0) => values.length > 0
  ? [0.1, 0.5, 0.9].map((p) => quantile(values, p).toFixed(digits)).join(' / ')
  : '–'

it('full office margins and payback (reference prices)', () => {
  const seeds = reportSeeds(40)
  for (const level of FLOORS) {
    const margins = seeds.map((seed) => {
      const pf = fullOffice(seed, level)
      // Section 4.9 assumes that all nominal capacity is sold. Use the live cost calculation
      // at reference prices, before client-specific errors, delays, bonuses, and external licences.
      const revenue = capacityOf(pf) * SB_FEE
      return (revenue - closeMonth(pf, 2, 0).report.expenses) / revenue * 100
    })
    const target = TARGET_MARGINS[level - 1]
    say(`full floor ${level} margin p10/med/p90 ${spread(margins, 2)}% (target ${target}%)`)
    expect(Math.abs(quantile(margins, 0.5) - target), `floor ${level} reference margin`).toBeLessThanOrEqual(5)
  }
  const specialist = LEVEL_CAPACITY[START_LEVEL.steady - 1]
  for (const item of PIECE_IDS) {
    const months = paybackMonths(item, specialist)
    say(`gear ${item}: ${months === null ? 'no direct return' : `${months.toFixed(2)} months`}`)
    if (months !== null) {
      expect(months, item).toBeGreaterThanOrEqual(3)
      expect(months, item).toBeLessThanOrEqual(7)
    }
  }
  say(`laptop used/new: ${usedComputerPayback(specialist)?.toFixed(2)} / ${paybackMonths('computer', specialist)?.toFixed(2)} months`)

  // An ongoing subscription has a monthly break-even point. The development project has a separate capital payback.
  const small = fullOffice(seeds[0], 2)
  const extraSb = capacityOf(small) - capacityOf({ ...small, program: false })
  say(`subscription: ${LICENCE.program / SB_FEE} extra sb per seat per month, ${(LICENCE.program * OFFICES[2].people / (extraSb * SB_FEE) * 100).toFixed(1)}% of the small office's extra capacity`)
  let dev = { ...NO_DEV, started: true, team: [3, 3, 4].map((level, i) => ({ level, tenure: 0, id: String(i), name: String(i) })) }
  let buildCost = PROGRAM_COST
  let buildMonths = 0
  while (!programDone(dev)) {
    buildCost += employerCost(devSalaryTotal(dev))
    buildMonths += 1
    dev = advanceDev(dev)
  }
  const hq = fullOffice(seeds[0], 5)
  const savings = licenceTotal({ ...hq, dev: NO_DEV, program: true }) - licenceTotal(hq)
  const payback = buildCost / (savings + devLicence(dev) - devMaintenance(dev))
  expect(buildMonths + payback).toBeGreaterThanOrEqual(12)
  expect(buildMonths + payback).toBeLessThanOrEqual(24)
  say(`own program: ${buildMonths} build months + ${payback.toFixed(2)} operating months = ${(buildMonths + payback).toFixed(2)} months (licences and upkeep only)`)

  for (const city of CITY_IDS) {
    const branch = { ...newBranch(city, { id: 'manager', name: 'Manager', level: 4 }, 1), clients: CITIES[city].cap, health: 100 }
    const net = Array.from({ length: 12 }, (_, i) => branchResult(branch, i + 1).net).reduce((sum, amount) => sum + amount, 0) / 12
    say(`branch ${city}: ${(BRANCH_COST / net).toFixed(1)} months at capacity before repairs`)
  }
})

it('a team of the best cards against an all-common team (live bot teams)', () => {
  // The smart bot's team at a month on floors 3, 4 and 5, every card redrawn at one rarity (the same draws for every
  // rarity, wage expectation included). Profit: the team's capacity sold at this year's list fee, less the expected
  // error compensation and the month's recurring costs.
  const checkpoints: Record<number, OfficeLevel> = { 100: 3, 160: 4, 240: 5 }
  const gains = new Map<string, number[]>()
  for (const seed of reportSeeds(12)) {
    playLong(withDevs, seed, 241, (state) => {
      const pf = state.portfolio!
      if (checkpoints[state.month] !== pf.level) return
      const index = priceIndex(pf.seed, state.month)
      const redrawn = (rarity: Rarity) => {
        const rand = mulberry32(seed * 7_919 + state.month)
        const employees = pf.employees.map((e) => {
          const card = drawCard(rarity, e.level, pf.level, rand, e.specialty)
          return { ...e, card, salary: grossSalary(e.level, wagePercentOf({ trait: e.trait, card }), minimumWage(index)) }
        })
        const team = { ...pf, employees }
        const revenue = capacityOf(team) * priced(SB_FEE, index)
        return revenue * (1 - errorRisk({ ...team, riskBoost: 0, overtime: 0 }) * ERROR_PENALTY_PERCENT / 10_000) - monthCosts(team, state.month).total
      }
      const base = redrawn('common')
      for (const rarity of RARITY_IDS.slice(1).filter((r) => RARITIES[r].floor <= pf.level)) {
        const key = `${pf.level} ${rarity}`
        gains.set(key, [...(gains.get(key) ?? []), 100 * (redrawn(rarity) - base) / Math.abs(base)])
      }
    })
  }
  for (const level of [3, 4, 5]) {
    say(`floor ${level} bot team with every card redrawn, profit vs all-common p10/med/p90: ${RARITY_IDS.slice(1).filter((r) => RARITIES[r].floor <= level).map((r) => `${r} ${spread(gains.get(`${level} ${r}`) ?? [], 1)}%`).join(' · ')}`)
  }
})

it('state incentives: how often each line pays on each floor (smart bot)', () => {
  const ids = ['discount', 'women', 'youth', 'minWage', 'disabled', 'iskur', 'extra'] as const
  const seen = new Map<number, { closes: number; paid: Record<string, number>; amount: Record<string, number>; income: number }>()
  for (const seed of reportSeeds(20)) {
    playLong(withDevs, seed, 230, (state, report) => {
      const level = state.portfolio!.level
      if (level < 2) return
      const row = seen.get(level) ?? { closes: 0, paid: {}, amount: {}, income: 0 }
      row.closes += 1
      row.income += report.income
      for (const id of ids) {
        const amount = report.incentives?.[id] ?? 0
        if (amount > 0) { row.paid[id] = (row.paid[id] ?? 0) + 1; row.amount[id] = (row.amount[id] ?? 0) + amount }
      }
      seen.set(level, row)
    })
  }
  for (const [level, row] of [...seen].sort((a, b) => a[0] - b[0])) {
    say(`floor ${level} incentives (share of closes paid, share of revenue): ${ids.map((id) => `${id} ${(100 * (row.paid[id] ?? 0) / row.closes).toFixed(0)}% / ${(100 * (row.amount[id] ?? 0) / row.income).toFixed(2)}%`).join(' · ')} (closes ${row.closes})`)
  }
})

it('live 260-month pace and operating trace', () => {
  const seeds = reportSeeds(40)
  const checkpoints = [6, 16, 36, 60, 84, 112, 156, 200, 235, 261]
  const snapshots = new Map<number, Array<{ cash: number; level: OfficeLevel; income: number; net: number }>>()
  const operating = new Map<OfficeLevel, number[]>()
  const financial = new Map<OfficeLevel, number[]>()
  const moodsAt120: number[] = []
  const rows = seeds.map((seed) => {
    const full = new Map<OfficeLevel, { income: number; operating: number; interest: number }>()
    const result = playLong(withDevs, seed, 260, (state, report) => {
      const pf = state.portfolio!
      if (state.month === 120 && pf.employees.length > 0) {
        moodsAt120.push(pf.employees.reduce((sum, employee) => sum + employee.morale, 0) / pf.employees.length)
      }
      if (checkpoints.includes(state.month)) {
        const one = snapshots.get(state.month) ?? []
        one.push({ cash: state.cash, level: pf.level, income: report.income, net: report.net })
        snapshots.set(state.month, one)
      }
      if (pf.employees.length + 1 < OFFICES[pf.level].people || report.workload < report.capacity * 0.85 ||
          (pf.level === 5 && !programDone(pf.dev)) || report.income <= 0) return
      const sums = full.get(pf.level) ?? { income: 0, operating: 0, interest: 0 }
      sums.income += report.income
      sums.operating += report.income - report.expenses + report.moveCost - report.penalty -
        (report.insurance?.fine ?? 0) + (report.insurance?.covered ?? 0)
      // Deposit interest is financial income: it is not part of the operating margin and is reported on its own line.
      sums.interest += report.interest
      full.set(pf.level, sums)
    })
    for (const [level, sums] of full) {
      const margins = operating.get(level) ?? []
      margins.push(100 * sums.operating / sums.income)
      operating.set(level, margins)
      financial.set(level, [...(financial.get(level) ?? []), 100 * sums.interest / sums.income])
    }
    return result
  })

  const restructured = rows.filter((r) => r.restructuredAt)
  say(`smart bot: ${restructured.length}/${seeds.length} restructurings, ${rows.filter((r) => r.programAt).length}/${seeds.length} completed the own program`)
  for (const level of FLOORS) {
    const margins = operating.get(level) ?? []
    say(`live floor ${level} operating margin p10/med/p90 ${spread(margins, 2)}% (n=${margins.length}), deposit interest on top ${spread(financial.get(level) ?? [], 2)}% of revenue`)
    if (level === 1) continue
    const reached = rows.map((r) => r.at[level]).filter(Boolean)
    const median = reached.length ? quantile(reached, 0.5) : undefined
    // The portfolio loop starts in month 2. The first three played months take 3, 5 and 10 minutes.
    const days = median === undefined ? '–' : [24, 18, 12].map((pace) => ((0.3 + Math.max(0, median - 5)) / pace).toFixed(1)).join(' / ')
    say(`floor ${level}: ${reached.length}/${seeds.length} reached, p10/med/p90 ${spread(reached)} months (target ${TARGET_ARRIVALS[level - 1]}), median days ${days} (24/18/12 months per day)`)
  }
  say(`month 120: team morale p10/med/p90 ${spread(moodsAt120, 1)}/100 (n=${moodsAt120.length})`)
  for (const [month, values] of snapshots) {
    const med = (pick: (row: typeof values[number]) => number) => quantile(values.map(pick), 0.5)
    say(`month ${month}: n=${values.length} median floor ${med((r) => r.level)}, cash ${(med((r) => r.cash) / 100).toFixed(0)} TL, revenue ${(med((r) => r.income) / 100).toFixed(0)} TL, net ${(med((r) => r.net) / 100).toFixed(0)} TL`)
  }
  expect(restructured.map((row) => row.restructuredAt), 'smart bot restructuring months').toEqual([])
})

it('fee lag alone does not push a normal player into restructuring', () => {
  // Fees catch up only through the January negotiation and the yearly renewal. A player who never asks for a real
  // raise and forgets the January catch-up for half the clients grows slower, but must not be restructured (floor 4 runs
  // on a 13% full-office margin while wages step up every January).
  const seeds = reportSeeds(20)
  const rows = seeds.map((seed) => playLong(withHabits({ realAsk: false, catchUpShare: 0.5 }), seed, 260))
  const floor4 = rows.map((row) => row.at[4]).filter(Boolean)
  say(`fee lag (no real ask, half the January catch-ups forgotten): floor 4 ${floor4.length}/${seeds.length}, median month ${floor4.length ? quantile(floor4, 0.5) : '–'}`)
  expect(rows.filter((row) => row.restructuredAt).map((row) => row.restructuredAt), 'restructuring months with fee lag').toEqual([])
})
