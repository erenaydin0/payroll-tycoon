/**
 * Credit and the building (E4), printed by `npm run balance`:
 * 1. the smart bot's credit: score bands over time, how often a month closes in the overdraft, loans taken, interest
 *    paid as a share of revenue per floor;
 * 2. buy vs rent: the same seeds with the bot that buys its building on floors 4 and 5 (withBuilding) and the one that
 *    rents (withDevs): floor-5 arrival, and cash and company value from the purchase on (real, first-year prices).
 */
import { expect, it } from 'vitest'
import { playLong, quantile, reportSeeds, say, withBuilding, withDevs } from './balanceBot'
import type { GameState } from './game'
import { priceIndex, real } from './inflation'
import type { OfficeLevel } from './portfolio'
import { SCORE_BANDS, scoreBand } from './portfolio/creditRules'
import { companyValue } from './valuation'

const med = (values: number[]) => values.length ? quantile(values, 0.5) : NaN
const mn = (kurus: number) => (kurus / 100 / 1_000_000).toFixed(1)

it('smart bot credit use', () => {
  const seeds = reportSeeds(20)
  const checkpoints = [24, 60, 120, 200, 260]
  const bands = new Map<number, string[]>()
  const interest = new Map<OfficeLevel, { interest: number; revenue: number }>()
  let closes = 0
  let overdraft = 0
  let missed = 0
  let kosgeb = 0
  let kobi = 0
  const rows = seeds.map((seed) => playLong(withDevs, seed, 260, (state, report) => {
    const pf = state.portfolio!
    const c = report.credit!
    closes += 1
    overdraft += Number(report.endingCash < 0)
    missed += c.missed
    if (c.drawn > 0) for (const loan of pf.credit?.loans ?? []) if (loan.taken === report.month) { if (loan.product === 'kosgeb') kosgeb += 1; else kobi += 1 }
    const sum = interest.get(pf.level) ?? { interest: 0, revenue: 0 }
    interest.set(pf.level, { interest: sum.interest + c.kmh + c.interest + c.late, revenue: sum.revenue + report.income })
    if (checkpoints.includes(state.month)) bands.set(state.month, [...(bands.get(state.month) ?? []), scoreBand(c.score).label])
  }))
  for (const month of checkpoints) {
    const seen = bands.get(month) ?? []
    say(`credit score at month ${month}: ${SCORE_BANDS.map((band) => `${band.label} ${seen.filter((label) => label === band.label).length}`).join(' · ')}`)
  }
  say(`overdraft closes ${overdraft}/${closes} (${(100 * overdraft / closes).toFixed(2)}%), missed instalments ${missed}, KOSGEB loans ${kosgeb} (${(kosgeb / seeds.length).toFixed(1)} per game), KOBİ loans ${kobi}`)
  for (const [level, sum] of [...interest].sort((a, b) => a[0] - b[0])) say(`floor ${level}: interest paid ${(100 * sum.interest / Math.max(1, sum.revenue)).toFixed(3)}% of revenue`)
  expect(rows.filter((r) => r.restructurings > 0)).toEqual([])
  expect(missed).toBe(0)
}, 900_000)

it('buy vs rent: the building is a long bet', () => {
  const seeds = reportSeeds(20)
  const after = [0, 12, 24, 36, 48, 60, 72, 84]
  const cashDiff = new Map<number, number[]>()
  const valueDiff = new Map<number, number[]>()
  const arrivals: number[] = []
  let restructured = 0
  for (const seed of seeds) {
    const rent = new Map<number, GameState>()
    const rented = playLong(withDevs, seed, 260, (state) => { rent.set(state.month, state) })
    let bought = 0
    const owned = playLong(withBuilding, seed, 260, (state) => {
      if (!bought && state.portfolio!.credit?.building) bought = state.month
      if (!bought) return
      const k = state.month - bought
      const other = rent.get(state.month)
      if (!after.includes(k) || !other) return
      const index = priceIndex(seed, state.month)
      const value = (s: GameState) => companyValue(s.portfolio!, s.cash, s.month + 1)
      cashDiff.set(k, [...(cashDiff.get(k) ?? []), real(state.cash - other.cash, index)])
      valueDiff.set(k, [...(valueDiff.get(k) ?? []), real(value(state) - value(other), index)])
    })
    restructured += Number(owned.restructurings > 0) + Number(rented.restructurings > 0)
    if (owned.at[5] && rented.at[5]) arrivals.push(owned.at[5] - rented.at[5])
    say(`buy vs rent seed ${seed}: bought month ${bought}, floor 5 ${owned.at[5] || '–'} vs ${rented.at[5] || '–'}`)
  }
  for (const k of after) {
    say(`  ${k} months after buying: cash (buy − rent) med ${mn(med(cashDiff.get(k) ?? []))} mn TL, company value med ${mn(med(valueDiff.get(k) ?? []))} mn TL (real, n=${cashDiff.get(k)?.length ?? 0})`)
  }
  say(`floor 5 arrival, buy − rent: p10/med/p90 ${[0.1, 0.5, 0.9].map((p) => quantile(arrivals, p).toFixed(0)).join(' / ')} months (n=${arrivals.length})`)
  expect(restructured).toBe(0)
  expect(Math.abs(med(arrivals))).toBeLessThanOrEqual(12)
}, 900_000)
