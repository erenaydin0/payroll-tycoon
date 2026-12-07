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
  deskPieces,
  sharedPeople,
  FOUNDER_CAPACITY,
  RENT,
  SEATS,
  TEAM_CAP,
  UPGRADES,
  capacityOf,
  createPortfolio,
  employeeCapacity,
  offersFor,
  upgradeStatus,
  GOKSEL_CAPACITY,
  GOKSEL_SALARY,
  newClient,
  catalogEntry,
  feeFor,
  workloadFor,
  salaryTotal,
  teamErrorRate,
  type Employee,
  type OfficeLevel,
} from './portfolio'
import { deskCost } from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(level: OfficeLevel, cash = 20_000_000): GameState {
  const s = run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
  )
  const portfolio = { ...createPortfolio(9, s.month, s.cash), level }
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio }
}

const person = (n: number): Employee => ({ id: `e${n}`, name: `Kişi ${n}`, archetype: 'steady', capacity: 34, salary: 120_000, tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} } })

describe('office seats and desks', () => {
  it('seats grow with the office; the first office seats nobody', () => {
    expect([SEATS[1], SEATS[2], SEATS[3]]).toEqual([0, 2, 4])
    const first = start(1)
    expect(run(first, { type: 'HIRE_EMPLOYEE', candidateId: first.portfolio!.candidates[0].id }).feedback?.code).toBe('LEVEL_REQUIRED')
  })

  it('a new office has no employee desks: buy one first, then two people may share it', () => {
    let s = start(2)
    expect(s.portfolio!.desks).toBe(0)
    expect(run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id }).feedback?.code).toBe('NO_DESK')
    s = run(s, { type: 'BUY_DESK' })
    expect(s.portfolio!.desks).toBe(1)
    expect(s.cash).toBe(start(2).cash - deskCost(0))
    s = run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id })
    s = run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id })
    expect(s.portfolio!.employees).toHaveLength(2)
    expect(run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0]?.id ?? 'x' }).feedback?.code).toBe('NO_DESK')
    expect(validateGameState(s).ok).toBe(true)
  })

  it('two people per desk: the second office holds four employees on its two desks', () => {
    expect([TEAM_CAP[2], TEAM_CAP[3], TEAM_CAP[4]]).toEqual([4, 8, 12])
    let s = start(2)
    s = run(s, { type: 'BUY_DESK' }, { type: 'BUY_DESK' })
    s = { ...s, portfolio: { ...s.portfolio!, employees: [person(1), person(2), person(3)] } }
    s = run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id })
    expect(s.portfolio!.employees).toHaveLength(4)
    expect(sharedPeople(4, 2)).toBe(4)
    expect(validateGameState(s).ok).toBe(true)
    expect(run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0]?.id ?? 'x' }).feedback?.code).toBe('TEAM_FULL')
  })

  it('the second office holds two desks, the modern one four; desks get pricier', () => {
    let s = start(2)
    s = run(s, { type: 'BUY_DESK' }, { type: 'BUY_DESK' })
    expect(s.portfolio!.desks).toBe(2)
    expect(run(s, { type: 'BUY_DESK' }).feedback?.code).toBe('DESKS_FULL')
    let big = start(3)
    for (let i = 0; i < 5; i += 1) big = run(big, { type: 'BUY_DESK' })
    expect(big.portfolio!.desks).toBe(SEATS[3])
    expect(deskCost(1)).toBeGreaterThan(deskCost(0))
    expect(run(start(1), { type: 'BUY_DESK' }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(run(start(2, 0), { type: 'BUY_DESK' }).feedback?.code).toBe('INSUFFICIENT_CASH')
  })

  it('only people beyond one-per-desk share, and they sit side by side on wide desks', () => {
    const pf = createPortfolio(1, 2, 0)
    const [a, b, c] = [person(1), person(2), person(3)]
    const at = (level: 2 | 3, desks: number, employees: Employee[]) => ({ ...pf, level, desks, employees })
    expect(sharedPeople(1, 1)).toBe(0)
    expect(sharedPeople(2, 1)).toBe(2)
    expect(sharedPeople(3, 2)).toBe(2)
    expect(sharedPeople(4, 2)).toBe(4)
    expect(employeeCapacity(at(2, 1, [a]), a)).toBe(34)
    expect(employeeCapacity(at(2, 1, [a, b]), a)).toBe(32)
    expect(employeeCapacity(at(2, 2, [a, b]), a)).toBe(34)
    expect(employeeCapacity(at(3, 2, [a, b, c]), c)).toBe(34) // the third person has a desk of their own
    expect(employeeCapacity(at(3, 2, [a, b, c]), a)).toBe(32)
    expect(capacityOf({ ...at(3, 2, [a, b]) })).toBe(FOUNDER_CAPACITY + 68)
    expect(deskPieces(3, 2)).toEqual([{ span: 2, people: [0, 1] }, { span: 1, people: [2] }])
    expect(deskPieces(1, 3)).toEqual([{ span: 1, people: [0] }, { span: 1, people: [] }, { span: 1, people: [] }])
    expect(deskPieces(0, 0)).toEqual([])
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
    expect(upgradeStatus(start(3).portfolio!, 99_999_999).target).toBe(4)
    expect(upgradeStatus(start(5).portfolio!, 99_999_999).target).toBeNull()
  })

  it('the top floor brings Goksel Bey with a fixed salary and simpler files', () => {
    expect(UPGRADES[4].cash).toBeGreaterThan(UPGRADES[3].cash)
    expect(RENT[4]).toBeGreaterThan(RENT[3])
    expect(SEATS[4]).toBe(6)
    const plain = createPortfolio(1, 3, 0)
    const floor = { ...plain, level: 4 as const }
    const withGoksel = { ...floor, goksel: true }
    expect(capacityOf(withGoksel)).toBe(capacityOf(floor) + GOKSEL_CAPACITY)
    expect(salaryTotal(withGoksel)).toBe(salaryTotal(floor) + GOKSEL_SALARY)
    expect(teamErrorRate(withGoksel)).toBeLessThan(teamErrorRate(floor))
    // moving in brings him along, and he shows in the report's salary line
    const entry = catalogEntry('mavi-firin')!
    const fee = feeFor(entry, entry.payrolls)
    const cleanLine = { clientId: entry.id, payrolls: entry.payrolls, fee, done: workloadFor(entry, entry.payrolls), paid: fee, late: false, penalty: 0 }
    let s = start(3, 50_000_000)
    s = { ...s, portfolio: { ...s.portfolio!, reputation: 100, offerIds: [], clients: ['mavi-firin', 'cicek-atolyesi', 'yildiz-kuafor', 'yesil-oto', 'ege-kirtasiye', 'mert-nalbur', 'deniz-kafe', 'sahil-pansiyon', 'anka-nakliyat', 'lale-eczanesi', 'mor-dershane'].map((id) => newClient(catalogEntry(id)!)), history: [{ month: 2, lines: [cleanLine], departed: [], income: cleanLine.paid, rent: 0, founder: 0, salary: 0, moveCost: 0, expenses: 0, eventNet: 0, goalBonus: 0, goals: [], penalty: 0, net: cleanLine.paid, startingCash: s.cash, endingCash: s.cash + cleanLine.paid, capacity: 48, workload: 0 }] } }
    const moved = run(s, { type: 'UPGRADE_OFFICE' })
    expect(moved.portfolio!.level).toBe(4)
    expect(moved.portfolio!.goksel).toBe(true)
    expect(validateGameState(moved).ok).toBe(true)
    const cheat = JSON.parse(JSON.stringify(start(3))) as { portfolio: { goksel: boolean } }
    cheat.portfolio.goksel = true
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

  it('a level 3 portfolio with eight people on four desks validates; nine do not', () => {
    const s = start(3)
    const eight = { ...s, portfolio: { ...s.portfolio!, desks: 4, employees: [1, 2, 3, 4, 5, 6, 7, 8].map(person) } }
    expect(validateGameState(eight).ok).toBe(true)
    const nine = { ...eight, portfolio: { ...eight.portfolio, employees: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(person) } }
    expect(validateGameState(nine).ok).toBe(false)
  })

  it('the catalog has parody names for every tier and unique ids', () => {
    const ids = CLIENT_CATALOG.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    const tier = (level: number) => CLIENT_CATALOG.filter((c) => (c.minLevel ?? 1) === level).length
    expect(tier(1)).toBeGreaterThanOrEqual(25)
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
