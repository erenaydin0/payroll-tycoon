import { grossSalary } from './economy'
import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'
import { WEEK_MOD_MIN } from './events'
import { upgradeStatus, capacityOf, createPortfolio, employeeErrorRate, FOUNDER_CAPACITY, offersFor, startMonth, type Employee } from './portfolio'
import { HAPPY_HOUR_COST, HAPPY_HOUR_PERCENT, MAX_OFFERS, PERKS, offerCountFor, REPUTATION_START, TRAINING_CAPACITY, minReputationFor, reputationDelta, trainingCost } from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(cash = 0, level: 1 | 2 = 1): GameState {
  const s = run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
  )
  const portfolio = { ...createPortfolio(7, s.month, s.cash), level }
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio }
}

const worker: Employee = { id: 'e1', name: 'Test Kişi', archetype: 'steady', born: -300, capacity: 180, salary: grossSalary(2), tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} } }
const withTeam = (s: GameState): GameState => ({ ...s, portfolio: { ...s.portfolio!, employees: [worker] } })

describe('perks', () => {
  it('the sales corner needs the modern office', () => {
    const level2 = start(20_000_000, 2)
    expect(run(level2, { type: 'BUY_PERK', perkId: 'sales' }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(PERKS.sales.level).toBe(3)
  })

  it('the sales corner adds an offer', () => {
    const pf = { ...start(20_000_000, 2).portfolio!, level: 3 as const, reputation: 100 }
    const without = Array.from({ length: 12 }, (_, i) => startMonth(pf, 20 + i, 0).portfolio.offerIds.length)
    const withSales = Array.from({ length: 12 }, (_, i) => startMonth({ ...pf, perks: ['sales'] }, 20 + i, 0).portfolio.offerIds.length)
    expect(withSales.reduce((a, b) => a + b, 0)).toBeGreaterThan(without.reduce((a, b) => a + b, 0))
  })

  it('offers per month follow reputation and a seeded roll instead of a fixed three', () => {
    const roll = (rep: number, r: number) => offerCountFor(rep, [], 2, r)
    expect(roll(10, 0.5)).toBeLessThan(roll(80, 0.5))
    expect(roll(50, 0.1)).toBeLessThan(roll(50, 0.9))
    expect(roll(0, 0)).toBeGreaterThanOrEqual(1)
    expect(roll(100, 1)).toBeLessThanOrEqual(6)
    expect(offerCountFor(100, ['sales'], 5, 0.9, 80)).toBe(MAX_OFFERS)
    const counts = new Set(Array.from({ length: 40 }, (_, m) => offersFor(1, m + 2, [], 45, [], 2).length))
    expect(counts.size).toBeGreaterThan(1)
  })
})

describe('training and Happy Hour', () => {
  it('a course raises capacity, lowers the error rate and costs that week', () => {
    const s = withTeam(start(10_000_000, 2))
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

  it('refuses a course that would push the month capacity past the floor, and stays valid', () => {
    const s = withTeam(start(10_000_000, 2))
    const low: GameState = { ...s, portfolio: { ...s.portfolio!, weekMod: WEEK_MOD_MIN + 1 } }
    const refused = run(low, { type: 'TRAIN', target: 'e1' })
    expect(refused.feedback?.code).toBe('TRAINING_TOO_MUCH')
    expect(refused.cash).toBe(low.cash)
    expect(refused.portfolio!.employees[0].trainings).toBe(0)
    let stacked = s
    for (let i = 0; i < 6; i += 1) {
      stacked = run(stacked, { type: 'TRAIN', target: 'founder' }, { type: 'TRAIN', target: 'e1' })
      expect(stacked.portfolio!.weekMod).toBeGreaterThanOrEqual(WEEK_MOD_MIN)
      expect(validateGameState(stacked).ok).toBe(true)
    }
  })

  it('Happy Hour adds capacity for one month only and cannot be doubled', () => {
    expect(run(start(5_000_000), { type: 'HAPPY_HOUR' }).feedback?.code).toBe('HAPPY_LOCKED') // level 1
    expect(run(start(5_000_000, 2), { type: 'HAPPY_HOUR' }).feedback?.code).toBe('HAPPY_LOCKED') // nobody to treat
    const s = withTeam(start(10_000_000, 2))
    const on = run(s, { type: 'HAPPY_HOUR' })
    expect(on.portfolio!.capBonus).toBe(HAPPY_HOUR_PERCENT)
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

  it('weighs late and wrong clients by their share of the fees, so many small clients cost no more than a few large ones', () => {
    // Ten equal clients: the per-client rule (−3 per late, −2 per wrong payroll).
    const ten = Array.from({ length: 10 }, (_, i) => ({ late: i < 2, penalty: i === 9 ? 1 : 0, fee: 100 }))
    expect(reputationDelta(ten, 0)).toBe(-6 - 2)
    // Fifty small clients and five large ones: five small errors are a sliver of the fees and cost the minimum point.
    const mixed = [...Array.from({ length: 50 }, (_, i) => ({ late: false, penalty: i < 5 ? 1 : 0, fee: 10 })), ...Array.from({ length: 5 }, () => ({ late: false, penalty: 0, fee: 1_000 }))]
    expect(reputationDelta(mixed, 0)).toBe(5 - 1)
    // The same office with one large client wrong: a tenth of the work, a full per-client penalty.
    const bigError = mixed.map((line, i) => ({ ...line, penalty: i === 50 ? 1 : 0 }))
    expect(reputationDelta(bigError, 0)).toBe(5 - 2)
  })

  it('an empty month earns nothing; only departures still cost', () => {
    expect(reputationDelta([], 0)).toBe(0)
    expect(reputationDelta([], 2)).toBe(-10)
  })

  it('a clean month needs at least one delivery to count for moving up', () => {
    const pf = createPortfolio(7, 3, 0)
    const report = { month: 2, lines: [], departed: [], income: 0, rent: 0, founder: 0, salary: 0, sgk: 0, licences: 0, moveCost: 0, expenses: 0, eventNet: 0, goalBonus: 0, goals: [], penalty: 0, interest: 0, tax: 0, net: 0, startingCash: 0, endingCash: 0, capacity: 48, workload: 0, staff: 0 }
    expect(upgradeStatus({ ...pf, history: [report] }, 0).onTimeOk).toBe(false)
    const line = { clientId: 'mavi-firin', payrolls: 3, fee: 100_000, done: 10, paid: 100_000, late: false, penalty: 0, feeIndex: 10_000 }
    expect(upgradeStatus({ ...pf, history: [{ ...report, lines: [line] }] }, 0).onTimeOk).toBe(true)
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

describe('investment validation', () => {
  it('rejects impossible investment data', () => {
    const base = JSON.parse(JSON.stringify(start(0, 1))) as { portfolio: Record<string, unknown> }
    const bad = (mutate: (p: Record<string, unknown>) => void) => { const c = JSON.parse(JSON.stringify(base)); mutate(c.portfolio); return validateGameState(c).ok }
    expect(bad((p) => { p.perks = ['nope'] })).toBe(false)
        expect(bad((p) => { p.reputation = 101 })).toBe(false)
    expect(bad((p) => { p.capBonus = 9 })).toBe(false)
    expect(bad((p) => { p.founderTrainings = 4 })).toBe(false)
  })
})
