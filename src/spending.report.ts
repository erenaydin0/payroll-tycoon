/**
 * E5 spending places: does each one pay back inside its window (MOBIL_GECIS.md 4.13)?
 *
 * Offices come from the managed bot with its own E5 spending switched off, six months after it reaches a floor.
 * Two measurements per item:
 * - estimate: the payback `spendingStatus` shows the player on that office (capacity on/off for benefits and
 *   certificates, the offer and document rules for the rest); the windows are checked on this one;
 * - fork: the same office played on twice, with the item and without it; the month the median cash difference
 *   turns positive. Forks diverge (other clients, other hires), so this is printed for comparison only.
 */
import { expect, it } from 'vitest'
import { botSpending, playMonth, quantile, reportSeeds, say, startGame, withDevs } from './balanceBot'
import { gameReducer, type GameAction, type GameState } from './game'
import type { OfficeLevel } from './portfolio'
import { spendingStatus, type SpendingCategory } from './portfolio/spending'
import type { BenefitId, CertId, DocId } from './portfolio/spendingRules'

const WINDOWS: Record<SpendingCategory, [number, number]> = { benefit: [3, 6], certificate: [6, 12], marketing: [6, 12], reputation: [12, 24], document: [12, 24] }
const FORK_MONTHS = 30
const SNAPSHOT_DELAY = 6

const median = (values: number[]) => (values.length ? quantile(values, 0.5) : NaN)
const fmt = (value: number) => (Number.isFinite(value) ? value.toFixed(1) : '–')

/** The managed bot's office six months after it reaches each floor, without its own E5 spending. */
function snapshots(seeds: number[]): Map<OfficeLevel, GameState[]> {
  const out = new Map<OfficeLevel, GameState[]>()
  for (const seed of seeds) {
    let s = startGame(seed)
    const reached: Partial<Record<OfficeLevel, number>> = {}
    for (let m = 0; m < 260; m += 1) {
      s = playMonth(s, withDevs)
      const level = s.portfolio!.level
      if (level >= 2 && reached[level] === undefined) reached[level] = s.month
      for (const l of [2, 3, 4, 5] as OfficeLevel[]) {
        if (reached[l] !== undefined && s.month === reached[l]! + SNAPSHOT_DELAY && s.portfolio!.level === l) out.set(l, [...(out.get(l) ?? []), s])
      }
      if (reached[5] !== undefined && s.month > reached[5]! + SNAPSHOT_DELAY) break
    }
  }
  return out
}

/** Month at which the median cash difference (with − without) turns positive, and the restructurings in either fork. */
function fork(states: GameState[], actions: (s: GameState) => GameAction[]): { payback: number; n: number; restructured: number } {
  const diffs: number[][] = Array.from({ length: FORK_MONTHS }, () => [])
  let n = 0
  let restructured = 0
  for (const base of states) {
    let withItem = base
    for (const action of actions(base)) withItem = gameReducer(withItem, action)
    if (withItem.portfolio === base.portfolio) continue
    n += 1
    let a = withItem
    let b = base
    for (let m = 0; m < FORK_MONTHS; m += 1) {
      a = playMonth(a, withDevs)
      b = playMonth(b, withDevs)
      diffs[m].push(a.cash - b.cash)
    }
    restructured += Number((a.portfolio!.restructuring?.count ?? 0) > (b.portfolio!.restructuring?.count ?? 0))
  }
  const month = diffs.findIndex((values) => values.length > 0 && median(values) >= 0)
  return { payback: month < 0 ? NaN : month + 1, n, restructured }
}

it('E5 spending pays back inside its window', () => {
  botSpending.on = false
  try {
    const seeds = reportSeeds(12)
    const offices = snapshots(seeds)
    // Each category on the floors it is meant for; the estimate is checked against the window.
    const meant: [SpendingCategory, string, OfficeLevel[]][] = [
      ['benefit', 'meal', [3, 4]], ['benefit', 'health', [3, 4]], ['benefit', 'shuttle', [3, 4]],
      ['certificate', 'sgk', [3, 4]], ['certificate', 'payroll', [3, 4]], ['certificate', 'kvkk', [3, 4]],
      ['marketing', 'step 1', [2, 3]], ['marketing', 'step 2', [3]], ['marketing', 'step 3', [4]],
      ['reputation', 'press', [2, 3]], ['reputation', 'csr', [2, 3]], ['reputation', 'award', [3, 4]],
      ['document', 'kvkk', [4, 5]], ['document', 'iso', [5]],
    ]
    const status = (s: GameState) => spendingStatus(s.portfolio!, s.month, s.cash)
    const estimate = (category: SpendingCategory, label: string, s: GameState): (number | null)[] => {
      const view = status(s)
      if (category === 'certificate') return view.certificates.filter((cell) => cell.cert === label).map((cell) => cell.payback)
      if (category === 'marketing') return [view.marketing[Number(label.slice(5))].payback]
      return [view.rows.find((row) => row.id === label && row.category === category)!.payback]
    }
    const actions = (category: SpendingCategory, label: string) => (s: GameState): GameAction[] => {
      switch (category) {
        case 'benefit': return [{ type: 'SET_BENEFIT', benefit: label as BenefitId, on: true }]
        // The certificate for everyone at once: the fork then shows a team-sized effect.
        case 'certificate': return s.portfolio!.employees.map((e) => ({ type: 'BUY_CERTIFICATE', employeeId: e.id, cert: label as CertId }))
        case 'marketing': return [{ type: 'SET_MARKETING', step: Number(label.slice(5)) }]
        case 'reputation': return [{ type: 'BUY_LATE', itemId: label }]
        case 'document': return [{ type: 'BUY_DOCUMENT', doc: label as DocId }]
      }
    }
    const misses: string[] = []
    for (const [category, label, levels] of meant) {
      for (const level of levels) {
        const states = offices.get(level) ?? []
        const values = states.flatMap((s) => estimate(category, label, s)).filter((value): value is number => value !== null)
        const result = fork(states, actions(category, label))
        const value = median(values)
        const [min, max] = WINDOWS[category]
        say(`${category} ${label} @${level}: estimate med ${fmt(value)} months (p10/p90 ${fmt(quantile(values, 0.1))}/${fmt(quantile(values, 0.9))}, n=${values.length}), fork ${fmt(result.payback)} months (n=${result.n}, extra restructurings ${result.restructured}), window ${min}–${max}`)
        if (Number.isFinite(value) && (value < min || value > max)) misses.push(`${category} ${label} @${level}: ${fmt(value)}`)
      }
    }
    expect(misses).toEqual([])
  } finally {
    botSpending.on = true
  }
})
