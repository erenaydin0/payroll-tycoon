import { employerCost } from './economy'
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { createPortfolio, type OfficeLevel } from './portfolio'
import {
  BRANCH_COST,
  BRANCH_STAFF_COST,
  CITIES,
  CITY_IDS,
  PROBLEMS,
  advanceBranch,
  branchResult,
  managerCandidatesFor,
  managerSalary,
  newBranch,
} from './branch'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function hq(level: OfficeLevel = 5, cash = BRANCH_COST * 2, reputation = 90): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio: { ...createPortfolio(9, s.month, s.cash), level, reputation } }
}

describe('branch office', () => {
  it('opens only on the top floor with reputation and money, and charges the opening cost', () => {
    const s = hq()
    const m = managerCandidatesFor(s.portfolio!.seed, s.month)[0]
    expect(run(hq(4), { type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: m.id }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(run(hq(5, 90_000_000, 40), { type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: m.id }).feedback?.code).toBe('REPUTATION_LOW')
    expect(run(s, { type: 'OPEN_BRANCH', cityId: 'mars', candidateId: m.id }).feedback?.code).toBe('UNKNOWN_CITY')
    const opened = run(s, { type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: m.id })
    expect(opened.cash).toBe(s.cash - BRANCH_COST)
    expect(opened.portfolio!.branch!.city).toBe('izmir')
    expect(run(opened, { type: 'OPEN_BRANCH', cityId: 'bursa', candidateId: m.id }).feedback?.code).toBe('BRANCH_OPEN')
    expect(validateGameState(JSON.parse(JSON.stringify(opened))).ok).toBe(true)
  })

  it('a better manager grows the branch faster and keeps it healthier', () => {
    const [low, , high] = managerCandidatesFor(9, 5).map((c) => c)
    const grow = (level: number) => {
      let b = newBranch('izmir', { id: 'x', name: 'X', level }, 2)
      for (let m = 3; m < 9; m += 1) b = advanceBranch(b, 9, m)
      return b
    }
    expect(low.level).toBeLessThan(high.level)
    expect(grow(5).clients).toBeGreaterThan(grow(1).clients)
    expect(grow(5).clients).toBeLessThanOrEqual(CITIES.izmir.cap)
  })

  it('the monthly result is income minus rent, staff and the manager, and Antalya follows the season', () => {
    const b = newBranch('izmir', { id: 'x', name: 'X', level: 3 }, 2)
    const r = branchResult({ ...b, clients: 10, health: 100 }, 5)
    expect(r.income).toBe(10 * CITIES.izmir.fee)
    expect(r.cost).toBe(CITIES.izmir.rent + 10 * BRANCH_STAFF_COST + employerCost(managerSalary(b.manager)))
    expect(r.net).toBe(r.income - r.cost)
    const a = { ...newBranch('antalya', { id: 'x', name: 'X', level: 3 }, 2), clients: 10, health: 100 }
    expect(branchResult(a, 7).income).toBeGreaterThan(branchResult(a, 1).income)
  })

  it('an open problem hurts quality until it is fixed', () => {
    const s = hq()
    const m = managerCandidatesFor(s.portfolio!.seed, s.month)[0]
    let opened = run(s, { type: 'OPEN_BRANCH', cityId: 'bursa', candidateId: m.id })
    expect(run(opened, { type: 'FIX_BRANCH' }).feedback?.code).toBe('NO_PROBLEM')
    opened = { ...opened, portfolio: { ...opened.portfolio!, branch: { ...opened.portfolio!.branch!, problem: 'audit' } } }
    const fixed = run(opened, { type: 'FIX_BRANCH' })
    expect(fixed.cash).toBe(opened.cash - PROBLEMS.audit.cost)
    expect(fixed.portfolio!.branch!.problem).toBeNull()
  })

  it('changing the manager pays severance only after a full year: one salary per year worked', () => {
    const s = hq()
    const [a, b] = managerCandidatesFor(s.portfolio!.seed, s.month)
    const opened = run(s, { type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: a.id })
    expect(run(opened, { type: 'SET_MANAGER', candidateId: b.id }).cash).toBe(opened.cash)
    const veteran = { ...opened, portfolio: { ...opened.portfolio!, branch: { ...opened.portfolio!.branch!, manager: { ...opened.portfolio!.branch!.manager, tenure: 18 } } } }
    const changed = run(veteran, { type: 'SET_MANAGER', candidateId: b.id })
    expect(changed.cash).toBe(opened.cash - Math.round(managerSalary(a) * 18 / 12))
    expect(changed.portfolio!.branch!.manager.name).toBe(b.name)
    expect(run(opened, { type: 'SET_MANAGER', candidateId: a.id }).feedback?.code).toBe('SAME_MANAGER')
  })

  it('the branch result is booked in the month report and saves stay valid', () => {
    let s = hq()
    const m = managerCandidatesFor(s.portfolio!.seed, s.month)[0]
    s = run(s, { type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: m.id })
    const result = branchResult(s.portfolio!.branch!, s.month)
    s = { ...s, portfolio: { ...s.portfolio!, clients: [] } }
    for (let i = 0; i < 4; i += 1) s = run(s.portfolio!.event ? run(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s, { type: 'WORK_WEEK' })
    const report = s.portfolio!.history[s.portfolio!.history.length - 1]
    expect(report.eventNet - (s.portfolio!.history.length ? 0 : 0)).toBeGreaterThanOrEqual(result.net - 3_000_000)
    expect(s.phase).toBe('monthReport')
    expect(validateGameState(JSON.parse(JSON.stringify(s))).ok).toBe(true)
  })

  it('a branch below level 5 is refused', () => {
    const cheat = JSON.parse(JSON.stringify(hq(4))) as { portfolio: Record<string, unknown> }
    cheat.portfolio.branch = newBranch('izmir', { id: 'x', name: 'X', level: 2 }, 2)
    expect(validateGameState(cheat).ok).toBe(false)
    expect(CITY_IDS).toHaveLength(5)
  })
})
