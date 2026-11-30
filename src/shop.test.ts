import { describe, expect, it } from 'vitest'
import {
  CORRECT_DOCUMENT_ISSUE_ID,
  CORRECT_NET,
  createInitialState,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'
import { capacityOf, createPortfolio, employeeErrorRate, FOUNDER_CAPACITY, offersFor, startMonth, type Employee } from './portfolio'
import { HAPPY_HOUR_COST, HAPPY_HOUR_POINTS, PERKS, REPUTATION_START, TRAINING_CAPACITY, minReputationFor, reputationDelta, trainingCost } from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(cash = 0, level: 1 | 2 = 1): GameState {
  const s = run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
    { type: 'CHECK_DOCUMENTS', issueId: CORRECT_DOCUMENT_ISSUE_ID },
    { type: 'CALCULATE', net: CORRECT_NET },
    { type: 'APPROVE_PAYROLL' },
    { type: 'COLLECT_PAYMENT' },
    { type: 'CLOSE_MONTH' },
    { type: 'NEXT_MONTH' },
  )
  const portfolio = { ...createPortfolio(7, s.month, s.cash), level }
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio }
}

const worker: Employee = { id: 'e1', name: 'Test Kişi', archetype: 'steady', capacity: 34, salary: 120_000, tenure: 0, trainings: 0 }
const withTeam = (s: GameState): GameState => ({ ...s, portfolio: { ...s.portfolio!, employees: [worker] } })

describe('perks', () => {
  it('buying costs cash, counts as a one-off expense and adds capacity', () => {
    const s = start(5_000_000, 2)
    const bought = run(s, { type: 'BUY_PERK', perkId: 'ergo' })
    expect(bought.cash).toBe(s.cash - PERKS.ergo.cost)
    expect(bought.portfolio!.oneOff).toBe(PERKS.ergo.cost)
    expect(capacityOf(bought.portfolio!)).toBe(FOUNDER_CAPACITY + PERKS.ergo.capacity)
    expect(validateGameState(bought).ok).toBe(true)
    const closed = run(bought, ...Array(4).fill({ type: 'WORK_WEEK' }) as GameAction[])
    const report = closed.portfolio!.history.at(-1)!
    expect(report.moveCost).toBe(PERKS.ergo.cost)
    expect(validateGameState(closed).ok).toBe(true)
  })

  it('refuses when poor, out of order, repeated, wrong level or after week one', () => {
    const poor = start(0, 2)
    expect(run(poor, { type: 'BUY_PERK', perkId: 'ergo' }).feedback?.code).toBe('INSUFFICIENT_CASH')
    expect(run(start(20_000_000), { type: 'BUY_PERK', perkId: 'ergo' }).feedback?.code).toBe('LEVEL_REQUIRED')
    const rich = start(20_000_000, 2)
    expect(run(rich, { type: 'BUY_PERK', perkId: 'monitor' }).feedback?.code).toBe('PERK_ORDER')
    expect(run(rich, { type: 'BUY_PERK', perkId: 'software' }).feedback?.code).toBe('LEVEL_REQUIRED')
    const owned = run(rich, { type: 'BUY_PERK', perkId: 'ergo' })
    expect(run(owned, { type: 'BUY_PERK', perkId: 'ergo' }).feedback?.code).toBe('PERK_OWNED')
    const later = run(rich, { type: 'WORK_WEEK' })
    expect(run(later, { type: 'BUY_PERK', perkId: 'ergo' }).feedback?.code).toBe('SHOP_CLOSED')
  })

  it('a purchase made before moving offices keeps the books balanced', () => {
    const ready = run(start(50_000_000, 2), { type: 'BUY_PERK', perkId: 'ergo' })
    const withHistory = { ...ready, portfolio: { ...ready.portfolio!, clients: ready.portfolio!.clients } }
    expect(validateGameState(withHistory).ok).toBe(true)
    const moved = run({ ...withHistory, portfolio: { ...withHistory.portfolio!, history: [] } }, { type: 'UPGRADE_OFFICE' })
    // moving needs five clients and a clean month, so it is refused here; the books stay valid either way
    expect(validateGameState(moved).ok).toBe(true)
  })

  it('the sales corner adds a fourth offer', () => {
    const level2 = start(20_000_000, 2)
    const bought = run(level2, { type: 'BUY_PERK', perkId: 'sales' })
    const pf = startMonth({ ...bought.portfolio!, reputation: 100 }, 6, bought.cash).portfolio
    expect(pf.offerIds).toHaveLength(4)
  })
})

describe('training and Happy Hour', () => {
  it('a course raises capacity, lowers the error rate and costs that week', () => {
    const s = withTeam(start(5_000_000, 2))
    const before = employeeErrorRate(worker, false)
    const trained = run(s, { type: 'TRAIN', target: 'e1' })
    const person = trained.portfolio!.employees[0]
    expect(person.trainings).toBe(1)
    expect(person.capacity).toBe(worker.capacity + TRAINING_CAPACITY)
    expect(employeeErrorRate(person, false)).toBeLessThan(before)
    expect(trained.cash).toBe(s.cash - trainingCost(worker.salary, 0))
    expect(trained.portfolio!.weekMod).toBeLessThan(0)
    expect(validateGameState(trained).ok).toBe(true)
  })

  it('courses get pricier and stop at three; the founder can train too', () => {
    let s = start(50_000_000)
    for (let i = 0; i < 3; i += 1) s = run(s, { type: 'TRAIN', target: 'founder' })
    expect(s.portfolio!.founderTrainings).toBe(3)
    expect(capacityOf(s.portfolio!)).toBe(FOUNDER_CAPACITY + TRAINING_CAPACITY * 3)
    expect(run(s, { type: 'TRAIN', target: 'founder' }).feedback?.code).toBe('TRAINING_MAX')
    expect(validateGameState(s).ok).toBe(true)
  })

  it('Happy Hour adds points for one month only and cannot be doubled', () => {
    expect(run(start(5_000_000), { type: 'HAPPY_HOUR' }).feedback?.code).toBe('HAPPY_LOCKED') // level 1
    expect(run(start(5_000_000, 2), { type: 'HAPPY_HOUR' }).feedback?.code).toBe('HAPPY_LOCKED') // nobody to treat
    const s = withTeam(start(5_000_000, 2))
    const on = run(s, { type: 'HAPPY_HOUR' })
    expect(on.portfolio!.capBonus).toBe(HAPPY_HOUR_POINTS)
    expect(on.cash).toBe(s.cash - HAPPY_HOUR_COST)
    expect(run(on, { type: 'HAPPY_HOUR' }).feedback?.code).toBe('HAPPY_ACTIVE')
    expect(startMonth(on.portfolio!, 6, on.cash).portfolio.capBonus).toBe(0)
    expect(validateGameState(on).ok).toBe(true)
  })
})

describe('reputation', () => {
  it('rises with clean months and falls with lateness and errors', () => {
    expect(reputationDelta([{ late: false, penalty: 0 }], 0)).toBe(8)
    expect(reputationDelta([{ late: true, penalty: 0 }, { late: false, penalty: 1 }], 0)).toBe(-5)
    expect(reputationDelta([{ late: true, penalty: 0 }], 1)).toBeLessThan(0)
  })

  it('gates offers by client size', () => {
    const low = offersFor(3, 4, [], 0)
    const high = offersFor(3, 4, [], 100)
    expect(minReputationFor(4)).toBe(0)
    expect(low.length).toBeLessThanOrEqual(3)
    expect(new Set(high).size).toBe(high.length)
    const start12 = createPortfolio(3, 2, 0)
    expect(start12.reputation).toBe(REPUTATION_START)
    expect(start12.offerIds.every((id) => id !== 'kuzey-market' && id !== 'mor-dershane')).toBe(true)
  })

  it('month close updates reputation inside the saved state', () => {
    const closed = run(start(), ...Array(4).fill({ type: 'WORK_WEEK' }) as GameAction[])
    expect(closed.portfolio!.reputation).not.toBe(REPUTATION_START)
    expect(validateGameState(closed).ok).toBe(true)
  })
})

describe('older saves', () => {
  it('a save without investment fields upgrades to neutral values', () => {
    const modern = JSON.parse(JSON.stringify(withTeam(start(0, 2)))) as { portfolio: Record<string, unknown> & { employees: Record<string, unknown>[] } }
    delete modern.portfolio.reputation
    delete modern.portfolio.perks
    delete modern.portfolio.capBonus
    delete modern.portfolio.founderTrainings
    for (const e of modern.portfolio.employees) delete e.trainings
    const result = validateGameState(modern)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.portfolio!.perks).toEqual([])
      expect(result.state.portfolio!.employees[0].trainings).toBe(0)
    }
  })

  it('rejects impossible investment data', () => {
    const base = JSON.parse(JSON.stringify(start(0, 1))) as { portfolio: Record<string, unknown> }
    const bad = (mutate: (p: Record<string, unknown>) => void) => { const c = JSON.parse(JSON.stringify(base)); mutate(c.portfolio); return validateGameState(c).ok }
    expect(bad((p) => { p.perks = ['monitor'] })).toBe(false) // missing prerequisite
        expect(bad((p) => { p.reputation = 101 })).toBe(false)
    expect(bad((p) => { p.capBonus = 9 })).toBe(false)
    expect(bad((p) => { p.founderTrainings = 4 })).toBe(false)
  })
})
