import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { OVERTIME_PLANS } from './crew'
import { billedView } from './portfolio/month'
import { newClient, catalogEntry, capacityOf, closeMonth, createPortfolio, errorRisk, startMonth } from './portfolio'

function start(): GameState {
  return gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
}
const withPortfolio = (state: GameState): GameState => ({ ...state, portfolio: createPortfolio(7, state.month, state.cash) })

describe('monthly overtime', () => {
  it('busier plans add capacity and risk', () => {
    const pf = createPortfolio(7, 2, 0)
    const base = capacityOf(pf)
    const busy = capacityOf({ ...pf, overtime: 1 })
    const very = capacityOf({ ...pf, overtime: 2 })
    expect(busy).toBeGreaterThan(base)
    expect(very).toBeGreaterThan(busy)
    expect(errorRisk({ ...pf, overtime: 2 })).toBeGreaterThan(errorRisk(pf))
    expect(errorRisk({ ...pf, overtime: 2 })).toBeGreaterThan(errorRisk({ ...pf, overtime: 1 }))
  })

  it('adds exactly the stated plan risk, however big the extra capacity is', () => {
    const pf = createPortfolio(7, 3, 0)
    const team = {
      ...pf,
      level: 2 as const,
      clients: [newClient(catalogEntry('mavi-firin')!)],
      employees: [{ id: 'e1', name: 'Test Kişi', archetype: 'junior' as const, born: -300, capacity: 30, salary: 100_000, trait: 'steady' as const, tenure: 0, trainings: 0, morale: 60, level: 1, gear: { computer: 'new' as const, pieces: {} } }],
    }
    for (const level of [1, 2]) {
      expect(errorRisk({ ...team, overtime: level }) - errorRisk(team)).toBe(OVERTIME_PLANS[level].risk)
    }
  })

  it('is chosen at the start of the month and can be changed until then', () => {
    const state = withPortfolio(start())
    const one = gameReducer(state, { type: 'SET_OVERTIME', level: 1 })
    expect(one.portfolio?.overtime).toBe(1)
    expect(gameReducer(one, { type: 'SET_OVERTIME', level: 0 }).portfolio?.overtime).toBe(0)
    expect(gameReducer(state, { type: 'SET_OVERTIME', level: 3 }).feedback?.code).toBe('BAD_OVERTIME')
  })

  it('changes mid-month, bills the busiest plan of a worked week and resets with the next month', () => {
    const state = withPortfolio(start())
    const mid: GameState = { ...state, portfolio: { ...state.portfolio!, week: 2 } }
    expect(gameReducer(mid, { type: 'SET_OVERTIME', level: 1 }).feedback?.code).toBe('OVERTIME_SET')
    const close = (s: GameState) => closeMonth(s.portfolio!, s.month, s.monthStartingCash).report
    const weeks = (s: GameState, n: number) => Array.from({ length: n }).reduce<GameState>((x) => gameReducer(x, { type: 'WORK_WEEK' }), s)
    const allMonth = weeks(gameReducer(state, { type: 'SET_OVERTIME', level: 2 }), 3)
    const oneWeek = weeks(gameReducer(weeks(gameReducer(state, { type: 'SET_OVERTIME', level: 2 }), 1), { type: 'SET_OVERTIME', level: 0 }), 2)
    expect(oneWeek.portfolio!.overtime).toBe(0)
    expect(close(oneWeek).expenses).toBe(close(allMonth).expenses)
    // The risk and the morale cost of the close follow the busiest plan any worked week used.
    expect(errorRisk(billedView(oneWeek.portfolio!))).toBe(errorRisk(allMonth.portfolio!))
    expect(errorRisk(billedView(oneWeek.portfolio!))).toBeGreaterThan(errorRisk(oneWeek.portfolio!))
    expect(startMonth({ ...state.portfolio!, overtime: 2 }, 3, 0).portfolio.overtime).toBe(0)
  })

  it('costs the team morale at month end', () => {
    let calm = withPortfolio(start())
    calm = { ...calm, portfolio: { ...calm.portfolio!, level: 2, employees: [{ id: 'e1', name: 'Test Kişi', archetype: 'steady', born: -300, capacity: 30, salary: 100_000, trait: 'steady', tenure: 3, trainings: 0, morale: 60, level: 1, gear: { computer: 'new' as const, pieces: {} } }] } }
    const hard: GameState = { ...calm, portfolio: { ...calm.portfolio!, overtime: 2 } }
    const finish = (s: GameState) => {
      let next = s
      for (let i = 0; i < 4 && next.phase === 'week'; i += 1) {
        if (next.portfolio?.event) next = { ...next, portfolio: { ...next.portfolio, event: null } }
        next = gameReducer(next, { type: 'WORK_WEEK' })
      }
      return next
    }
    expect(finish(hard).portfolio!.employees[0].morale).toBeLessThan(finish(calm).portfolio!.employees[0].morale)
  })

  it('overtime really adds work done, not just morale and risk costs', async () => {
    const { effectiveCapacity } = await import('./portfolio')
    const pf = createPortfolio(7, 2, 0)
    const normal = effectiveCapacity(pf)
    expect(effectiveCapacity({ ...pf, overtime: 1 })).toBe(normal + Math.floor((normal * OVERTIME_PLANS[1].capacity) / 100))
    expect(effectiveCapacity({ ...pf, overtime: 2 })).toBeGreaterThan(effectiveCapacity({ ...pf, overtime: 1 }))
  })
})
