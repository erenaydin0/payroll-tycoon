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
import {
  CLIENT_CATALOG,
  DESKS,
  FOUNDER_CAPACITY,
  RENT,
  SEATS,
  UPGRADES,
  capacityOf,
  createPortfolio,
  employeeCapacity,
  offersFor,
  upgradeStatus,
  type Employee,
  type OfficeLevel,
} from './portfolio'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(level: OfficeLevel, cash = 20_000_000): GameState {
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
  const portfolio = { ...createPortfolio(9, s.month, s.cash), level }
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio }
}

const person = (n: number): Employee => ({ id: `e${n}`, name: `Kişi ${n}`, archetype: 'steady', capacity: 34, salary: 120_000, tenure: 0, trainings: 0 })

describe('office seats and desks', () => {
  it('seats grow with the office; the first office seats nobody', () => {
    expect([SEATS[1], SEATS[2], SEATS[3]]).toEqual([0, 2, 4])
    expect(DESKS[3]).toBeGreaterThan(DESKS[2])
    const first = start(1)
    expect(run(first, { type: 'HIRE_EMPLOYEE', candidateId: first.portfolio!.candidates[0].id }).feedback?.code).toBe('LEVEL_REQUIRED')
  })

  it('hiring stops at the seat count', () => {
    let s = start(2)
    for (let i = 0; i < 3; i += 1) s = run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id })
    expect(s.portfolio!.employees).toHaveLength(2)
    expect(s.feedback?.code).toBe('TEAM_FULL')
    let big = start(3)
    for (let i = 0; i < 6; i += 1) big = run(big, { type: 'HIRE_EMPLOYEE', candidateId: big.portfolio!.candidates[0]?.id ?? 'x' })
    expect(big.portfolio!.employees.length).toBeLessThanOrEqual(4)
    expect(validateGameState(big).ok).toBe(true)
  })

  it('people only share desks once there are more of them than desks', () => {
    const pf = createPortfolio(1, 2, 0)
    const l2 = { ...pf, level: 2 as const }
    const l3 = { ...pf, level: 3 as const }
    const [a, b, c] = [person(1), person(2), person(3)]
    expect(employeeCapacity({ ...l2, employees: [a] }, a)).toBe(34)
    expect(employeeCapacity({ ...l2, employees: [a, b] }, a)).toBe(32)
    expect(employeeCapacity({ ...l3, employees: [a, b] }, a)).toBe(34)
    expect(employeeCapacity({ ...l3, employees: [a, b, c] }, a)).toBe(32)
    expect(capacityOf({ ...l3, employees: [a, b] })).toBe(FOUNDER_CAPACITY + 68)
  })
})

describe('moving up', () => {
  it('the modern office needs more than the second one', () => {
    expect(UPGRADES[3].cash).toBeGreaterThan(UPGRADES[2].cash)
    expect(UPGRADES[3].reputation).toBeGreaterThan(0)
    expect(RENT[3]).toBeGreaterThan(RENT[2])
  })

  it('moves from level 2 to 3 only with clients, cash, reputation and a clean month', () => {
    const s = start(2, 30_000_000)
    expect(upgradeStatus(s.portfolio!, s.cash).target).toBe(3)
    expect(run(s, { type: 'UPGRADE_OFFICE' }).feedback?.code).toBe('UPGRADE_NOT_READY')
    expect(upgradeStatus({ ...s.portfolio!, reputation: 100 }, s.cash).reputationOk).toBe(true)
    expect(upgradeStatus(start(3).portfolio!, 99_999_999).target).toBeNull()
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

  it('a level 3 portfolio with four people validates; five do not', () => {
    const s = start(3)
    const four = { ...s, portfolio: { ...s.portfolio!, employees: [1, 2, 3, 4].map(person) } }
    expect(validateGameState(four).ok).toBe(true)
    const five = { ...four, portfolio: { ...four.portfolio, employees: [1, 2, 3, 4, 5].map(person) } }
    expect(validateGameState(five).ok).toBe(false)
  })
})
