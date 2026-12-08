import { OFFICES, FOUNDER_CAPACITY, LEVEL_CAPACITY, grossSalary } from './economy'
import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'
import {
  CLIENT_CATALOG,
  capacityOf,
  createPortfolio,
  employeeCapacity,
  offersFor,
  upgradeStatus,
  KOKSAL_CAPACITY,
  KOKSAL_SALARY,
  newClient,
  salaryTotal,
  teamErrorRate,
  type Employee,
  type OfficeLevel,
} from './portfolio'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(level: OfficeLevel, cash = 20_000_000): GameState {
  const s = run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
  )
  const portfolio = { ...createPortfolio(9, s.month, s.cash), level }
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio }
}

const person = (n: number): Employee => ({ id: `e${n}`, name: `Kişi ${n}`, archetype: 'steady', born: -300, capacity: LEVEL_CAPACITY[1], salary: grossSalary(2), tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} } })

describe('office headcount', () => {
  it('hires without a desk purchase up to four employees plus the founder on level 2', () => {
    const first = start(1)
    expect(run(first, { type: 'HIRE_EMPLOYEE', candidateId: first.portfolio!.candidates[0].id }).feedback?.code).toBe('LEVEL_REQUIRED')

    let s = start(2)
    s = { ...s, portfolio: { ...s.portfolio!, employees: [1, 2, 3].map(person) } }
    s = run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id })
    expect(s.portfolio!.employees).toHaveLength(4)
    expect(validateGameState(s).ok).toBe(true)
    expect(run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id }).feedback?.code).toBe('TEAM_FULL')
  })

  it('applies the hot desk penalty to the founder and every employee above the normal limit', () => {
    const s = start(3)
    const employees = Array.from({ length: 20 }, (_, i) => person(i))
    const normal = { ...s.portfolio!, employees: employees.slice(0, 19) }
    const crowded = { ...normal, employees }
    expect(employeeCapacity(normal, employees[0])).toBe(180)
    expect(employeeCapacity(crowded, employees[0])).toBe(171)
    expect(employeeCapacity(crowded, employees[19])).toBe(171)
    expect(capacityOf(crowded)).toBe((FOUNDER_CAPACITY + 20 * 180) * 0.95)
  })
})

describe('moving up', () => {
  it('the modern office needs more than the second one', () => {
    expect(OFFICES[3].terms.cash).toBeGreaterThan(OFFICES[2].terms.cash)
    expect(OFFICES[3].terms.reputation).toBeGreaterThan(0)
    expect(OFFICES[3].rent).toBeGreaterThan(OFFICES[2].rent)
  })

  it('moves from level 2 to 3 only with workload, cash and reputation', () => {
    const s = start(2, 30_000_000)
    expect(upgradeStatus(s.portfolio!, s.cash).target).toBe(3)
    expect(run(s, { type: 'UPGRADE_OFFICE' }).feedback?.code).toBe('UPGRADE_NOT_READY')
    expect(upgradeStatus({ ...s.portfolio!, reputation: 100 }, s.cash).reputationOk).toBe(true)
    expect(upgradeStatus(start(3).portfolio!, 99_999_999).target).toBe(4)
    expect(upgradeStatus(start(5).portfolio!, 99_999_999).target).toBeNull()
  })

  it('the top floor brings Koksal Bey with a fixed salary and simpler files', () => {
    expect(OFFICES[4].terms.cash).toBeGreaterThan(OFFICES[3].terms.cash)
    expect(OFFICES[4].rent).toBeGreaterThan(OFFICES[3].rent)
    const plain = createPortfolio(1, 3, 0)
    const floor = { ...plain, level: 4 as const }
    const withKoksal = { ...floor, koksal: true }
    expect(capacityOf(withKoksal)).toBe(capacityOf(floor) + KOKSAL_CAPACITY)
    expect(salaryTotal(withKoksal)).toBe(salaryTotal(floor) + KOKSAL_SALARY)
    expect(teamErrorRate(withKoksal)).toBeLessThan(teamErrorRate(floor))
    let s = start(3, OFFICES[4].terms.cash)
    const clients = CLIENT_CATALOG.filter((entry) => entry.minLevel === 3).map((entry) => newClient(entry))
    s = { ...s, portfolio: { ...s.portfolio!, reputation: 100, offerIds: [], clients } }
    const moved = run(s, { type: 'UPGRADE_OFFICE' })
    expect(moved.portfolio!.level).toBe(4)
    expect(moved.portfolio!.koksal).toBe(true)
    expect(validateGameState(moved).ok).toBe(true)
    const cheat = JSON.parse(JSON.stringify(start(3))) as { portfolio: { koksal: boolean } }
    cheat.portfolio.koksal = true
    expect(validateGameState(cheat).ok).toBe(false)
  })

  it('holding and hospital clients are only offered to the top floor', () => {
    const top = CLIENT_CATALOG.filter((entry) => entry.minLevel === 4).map((entry) => entry.id)
    expect(top.length).toBeGreaterThanOrEqual(2)
    for (let month = 2; month < 40; month += 1) for (const id of offersFor(5, month, [], 100, [], 3)) expect(top).not.toContain(id)
    const seen = new Set<string>()
    for (let month = 2; month < 60; month += 1) offersFor(5, month, [], 100, [], 4).forEach((id) => seen.add(id))
    expect(top.some((id) => seen.has(id))).toBe(true)
  })

  it('big clients are only offered to the modern office', () => {
    const big = CLIENT_CATALOG.filter((entry) => entry.minLevel === 3).map((entry) => entry.id)
    expect(big.length).toBeGreaterThanOrEqual(3)
    for (let month = 2; month < 30; month += 1) {
      for (const id of offersFor(5, month, [], 100, [], 2)) expect(big).not.toContain(id)
    }
    const seen = new Set<string>()
    for (let month = 2; month < 40; month += 1) offersFor(5, month, [], 100, [], 3).forEach((id) => seen.add(id))
    expect(big.some((id) => seen.has(id))).toBe(true)
  })

  it('accepts a grandfathered team above the limit and closes hiring', () => {
    const s = start(3)
    const over = { ...s, portfolio: { ...s.portfolio!, employees: Array.from({ length: 24 }, (_, i) => person(i)) } }
    expect(validateGameState(over).ok).toBe(true)
    expect(run(over, { type: 'HIRE_BULK', level: 1, count: 1 }).feedback?.code).toBe('TEAM_FULL')
    expect(validateGameState({ ...over, portfolio: { ...over.portfolio, desks: 4 } }).ok).toBe(false)
  })

  it('the catalog has parody names for every tier and unique ids', () => {
    const ids = CLIENT_CATALOG.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    const tier = (level: number) => CLIENT_CATALOG.filter((c) => (c.minLevel ?? 1) === level).length
    expect(tier(1)).toBeGreaterThanOrEqual(20)
    expect(tier(3)).toBeGreaterThanOrEqual(10)
    expect(tier(4)).toBeGreaterThanOrEqual(15)
    expect(tier(5)).toBeGreaterThanOrEqual(20)
    expect(CLIENT_CATALOG.find((c) => c.id === 'googol')?.minLevel).toBe(5)
    for (const c of CLIENT_CATALOG) expect(c.deadline >= 2 && c.deadline <= 4 && c.payrolls >= 2).toBe(true)
  })

  it('headquarters offers mix big and small clients', () => {
    const seen = new Set<string>()
    for (let month = 2; month < 40; month += 1) offersFor(7, month, [], 100, [], 5).forEach((id) => seen.add(id))
    const levels = [...seen].map((id) => CLIENT_CATALOG.find((c) => c.id === id)!.minLevel ?? 1)
    expect(levels.some((l) => l === 5)).toBe(true)
    expect(levels.some((l) => l < 4)).toBe(true)
  })
})
