import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { createPortfolio, type Employee, type OfficeLevel } from './portfolio'
import { LATE_ITEMS, NO_LATE, fairBonus, lateItem, nextRival, rivalLoss } from './lateGame'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
const person = (n: number): Employee => ({ id: `e${n}`, name: `Kişi ${n}`, archetype: 'steady', capacity: 34, salary: 120_000, tenure: 0, trainings: 0, trait: 'steady', morale: 50, level: 2 })

function hq(level: OfficeLevel, cash = 90_000_000): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const pf = { ...createPortfolio(9, s.month, s.cash), level, employees: [person(1), person(2)], desks: 1 }
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio: pf }
}

describe('late-game spending', () => {
  it('fairs carry real event names', () => {
    const names = LATE_ITEMS.filter((i) => i.kind === 'fair').map((i) => i.label).join('|')
    for (const name of ['New HR Summit', 'CHRO Summit', 'Kariyer.net', 'GPA']) expect(names).toContain(name)
    expect(LATE_ITEMS.filter((i) => i.kind === 'fair')).toHaveLength(4)
    expect(LATE_ITEMS.find((i) => i.id === 'gpa')!.month).toBe(12)
  })

  it('a party lifts morale, costs money and waits a year', () => {
    const s = hq(3)
    const cost = lateItem('newyear')!.cost
    const done = run(s, { type: 'BUY_LATE', itemId: 'newyear' })
    expect(done.cash).toBe(s.cash - cost)
    expect(done.portfolio!.employees.every((e) => e.morale === 58)).toBe(true)
    expect(run(done, { type: 'BUY_LATE', itemId: 'newyear' }).feedback?.code).toBe('COOLDOWN')
    expect(validateGameState(JSON.parse(JSON.stringify(done))).ok).toBe(true)
  })

  it('the training camp gives everyone a course', () => {
    const done = run(hq(4), { type: 'BUY_LATE', itemId: 'camp' })
    expect(done.portfolio!.employees.map((e) => e.trainings)).toEqual([1, 1])
    expect(done.portfolio!.employees[0].capacity).toBeGreaterThan(34)
  })

  it('a fair raises reputation and client satisfaction and brings an extra offer next month', () => {
    const s = hq(4)
    const base = { ...s, month: 6, portfolio: { ...s.portfolio!, reputation: 40 } }
    expect(run({ ...base, month: 7 }, { type: 'BUY_LATE', itemId: 'ik-zirvesi' }).feedback?.code).toBe('NOT_SEASON')
    const done = run(base, { type: 'BUY_LATE', itemId: 'ik-zirvesi' })
    expect(done.portfolio!.reputation).toBe(48)
    expect(done.portfolio!.clients.every((c, i) => c.loyalty === Math.min(100, base.portfolio!.clients[i].loyalty + 6))).toBe(true)
    expect(fairBonus(done.portfolio!.late, done.month + 1)).toBe(1)
    expect(fairBonus(done.portfolio!.late, done.month + 2)).toBe(0)
  })

  it('office level gates the items', () => {
    expect(run(hq(3), { type: 'BUY_LATE', itemId: 'chro-summit' }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(run(hq(2), { type: 'BUY_LATE', itemId: 'newyear' }).feedback?.code).toBe('LEVEL_REQUIRED')
  })

  it('the rival grows only on the top floors and the campaign pushes it back', () => {
    expect(nextRival(10, 3)).toBe(0)
    expect(nextRival(10, 4)).toBe(13)
    expect(rivalLoss({ rival: 29 })).toBe(0)
    expect([30, 60, 90].map((rival) => rivalLoss({ rival }))).toEqual([3, 5, 7])
    const s = hq(4)
    const hot = { ...s, portfolio: { ...s.portfolio!, late: { ...NO_LATE, rival: 60 } } }
    expect(run(hot, { type: 'BUY_LATE', itemId: 'campaign' }).portfolio!.late.rival).toBe(30)
    const calm = { ...s, portfolio: { ...s.portfolio!, late: { ...NO_LATE, rival: 0 } } }
    expect(run(calm, { type: 'BUY_LATE', itemId: 'campaign' }).feedback?.code).toBe('NO_PRESSURE')
  })

  it('bad values are refused', () => {
    const s = hq(4)
    const bad = JSON.parse(JSON.stringify(s)) as { portfolio: { late: Record<string, unknown> } }
    bad.portfolio.late.rival = 500
    expect(validateGameState(bad).ok).toBe(false)
  })
})
