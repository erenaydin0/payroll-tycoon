import { grossSalary } from './economy'
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { createPortfolio, startMonth, type Employee, type OfficeLevel } from './portfolio'
import { LATE_ITEMS, NO_LATE, fairBonus, lateItem } from './lateGame'
import { RIVAL_IDS, marketPressure, nextRivalFirms, rivalFirms, rivalLoss } from './rivals'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
const person = (n: number): Employee => ({ id: `e${n}`, name: `Kişi ${n}`, archetype: 'steady', born: -300, capacity: 180, salary: grossSalary(2), tenure: 0, trainings: 0, trait: 'steady', morale: 50, level: 2, gear: { computer: 'new' as const, pieces: {} } })

function hq(level: OfficeLevel, cash = Math.max(...LATE_ITEMS.map((item) => item.cost)) * 2): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const pf = { ...createPortfolio(9, s.month, s.cash), level, employees: [person(1), person(2)] }
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio: pf }
}

describe('late-game spending', () => {
  it('fairs carry the invented event names', () => {
    const names = LATE_ITEMS.filter((i) => i.kind === 'fair').map((i) => i.label).join('|')
    for (const name of ['Yeni İK Buluşması', 'İK Direktörleri Zirvesi', 'İK Zirvesi', 'Dünya Bordro Zirvesi']) expect(names).toContain(name)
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

  it('the leading firm drives pressure and the campaign pushes it back', () => {
    expect(rivalLoss({ rival: 29 })).toBe(0)
    expect([30, 50, 51, 100].map((rival) => rivalLoss({ rival }))).toEqual([3, 3, 0, 0])
    const s = hq(4)
    const hot = { ...s, portfolio: { ...s.portfolio!, late: { ...NO_LATE, rival: 60 } } }
    expect(marketPressure(run(hot, { type: 'BUY_LATE', itemId: 'campaign' }).portfolio!.late)).toBe(30)
    const firms = rivalFirms(hot.portfolio.late)
    const crowded = { ...hot, portfolio: { ...hot.portfolio, late: { last: {}, firms: { ...firms, pusula: { ...firms.pusula, pressure: 72 } } } } }
    const after = rivalFirms(run(crowded, { type: 'BUY_LATE', itemId: 'campaign' }).portfolio!.late)
    expect(after.pusula.pressure).toBe(42)
    expect(after.kartal.pressure).toBe(60)
    const calm = { ...s, portfolio: { ...s.portfolio!, late: { ...NO_LATE, rival: 0 } } }
    expect(run(calm, { type: 'BUY_LATE', itemId: 'campaign' }).feedback?.code).toBe('NO_PRESSURE')
  })

  it('bad values are refused', () => {
    const s = hq(4)
    const bad = JSON.parse(JSON.stringify(s)) as { portfolio: { late: Record<string, unknown> } }
    bad.portfolio.late = { last: {}, rival: 500 }
    expect(validateGameState(bad).ok).toBe(false)
  })
})

describe('rival market', () => {
  it('carries Kartal pressure and offer history when loading a single-rival save', () => {
    const s = hq(4)
    const state = { ...s, month: 12, portfolio: { ...s.portfolio!, late: { last: {}, rival: 52 }, rivalOfferMonth: 11 } }
    expect(validateGameState(state).ok).toBe(true)
    const migrated = startMonth(state.portfolio, 13, state.cash).portfolio
    const firms = rivalFirms(migrated.late)
    expect(firms.kartal.lastOffer).toBe(11)
    expect(firms.kartal.pressure).toBeGreaterThanOrEqual(52)
    expect(Object.keys(firms)).toEqual(RIVAL_IDS)
  })

  it('starts with five small firms and their growth separates over a ten-year run', () => {
    const initial = rivalFirms(NO_LATE)
    expect(RIVAL_IDS).toHaveLength(5)
    let firms = initial
    for (let month = 2; month <= 120; month += 1) firms = nextRivalFirms(firms, 9, month, month < 55 ? 1 : 4)
    expect(firms.mahalle.level).toBeLessThanOrEqual(2)
    expect(Object.values(firms).some((firm) => firm.level >= 4)).toBe(true)
    expect(new Set(Object.values(firms).map((firm) => firm.clients)).size).toBeGreaterThan(2)
    expect(Object.values(nextRivalFirms(initial, 9, 2, 1)).every((firm) => firm.level === 1 && firm.pressure === 0)).toBe(true)
  })
})
