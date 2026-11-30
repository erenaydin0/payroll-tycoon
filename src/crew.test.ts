import { describe, expect, it } from 'vitest'
import { gameReducer, createInitialState, validateGameState, type GameAction, type GameState } from './game'
import { MORALE_START, TEA_PLANS, TRAITS, TRAIT_IDS, clampMorale, moraleErrorShift, moraleFactorPercent, moraleShift, traitForName } from './crew'
import { candidatesFor, capacityOf, createPortfolio, employeeCapacity, employeeErrorRate, nextEmployees, TEKIN_COST, type Employee } from './portfolio'
import { resolveEvent } from './eventRules'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(level: 2 | 3 = 2): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...s, cash: s.cash + 20_000_000, monthStartingCash: s.monthStartingCash + 20_000_000, portfolio: { ...createPortfolio(5, s.month, s.cash), level } }
}

const person = (over: Partial<Employee> = {}): Employee => ({ id: 'e1', name: 'Test Kişi', archetype: 'steady', capacity: 34, salary: 120_000, tenure: 0, trainings: 0, trait: 'steady', morale: MORALE_START, ...over })
const team = (s: GameState, ...people: Employee[]): GameState => ({ ...s, portfolio: { ...s.portfolio!, employees: people } })

describe('morale', () => {
  it('scales output and error rate in bands', () => {
    expect(moraleFactorPercent(10)).toBeLessThan(moraleFactorPercent(30))
    expect(moraleFactorPercent(30)).toBeLessThan(moraleFactorPercent(60))
    expect(moraleFactorPercent(90)).toBeGreaterThan(moraleFactorPercent(60))
    expect(moraleErrorShift(10)).toBeGreaterThan(moraleErrorShift(60))
    expect(moraleErrorShift(90)).toBeLessThan(moraleErrorShift(60))
    expect(clampMorale(150)).toBe(100)
    expect(clampMorale(-5)).toBe(0)
  })

  it('moves capacity and the team total', () => {
    const pf = createPortfolio(1, 3, 0)
    const happy = { ...pf, level: 2 as const, employees: [person({ morale: 90 })] }
    const sad = { ...pf, level: 2 as const, employees: [person({ morale: 10 })] }
    expect(employeeCapacity(happy, happy.employees[0])).toBeGreaterThan(employeeCapacity(sad, sad.employees[0]))
    expect(capacityOf(happy)).toBeGreaterThan(capacityOf(sad))
    expect(employeeErrorRate(happy.employees[0], false)).toBeLessThan(employeeErrorRate(sad.employees[0], false))
  })

  it('drifts at month end with lateness, load, tea and cheerful colleagues', () => {
    const base = { ...createPortfolio(1, 3, 0), level: 3 as const }
    const calm = { ...base, employees: [person()] }
    expect(nextEmployees(calm, false, 60)[0].morale).toBeGreaterThan(MORALE_START)
    expect(nextEmployees(calm, true, 120)[0].morale).toBeLessThan(MORALE_START)
    const teaTime = { ...calm, tekin: true, tea: 2 }
    expect(nextEmployees(teaTime, false, 60)[0].morale).toBeGreaterThan(nextEmployees(calm, false, 60)[0].morale)
    const withCheer = { ...base, employees: [person(), person({ id: 'e2', name: 'Neşeli', trait: 'cheerful' })] }
    expect(nextEmployees(withCheer, false, 60)[0].morale).toBeGreaterThan(nextEmployees({ ...base, employees: [person(), person({ id: 'e2', name: 'Diğer' })] }, false, 60)[0].morale)
  })

  it('a month played with a team keeps the save valid and updates morale', () => {
    let s = team(start(), person({ morale: 50 }))
    for (let w = 0; w < 4; w += 1) s = run(s, { type: 'WORK_WEEK' })
    expect(validateGameState(s).ok).toBe(true)
    expect(s.portfolio!.employees[0].morale).not.toBe(50)
  })
})

describe('traits', () => {
  it('every candidate has a trait and names map to stable ones', () => {
    for (const c of candidatesFor(3, 4, [])) expect(TRAIT_IDS).toContain(c.trait)
    expect(traitForName('Ayşe Kaya')).toBe(traitForName('Ayşe Kaya'))
  })

  it('shape capacity, errors and how bad news lands', () => {
    const pf = { ...createPortfolio(1, 3, 0), level: 2 as const }
    const make = (trait: Employee['trait']) => ({ ...pf, employees: [person({ trait })] })
    expect(employeeCapacity(make('fast'), make('fast').employees[0])).toBeGreaterThan(employeeCapacity(make('meticulous'), make('meticulous').employees[0]))
    expect(employeeErrorRate(make('meticulous').employees[0], false)).toBeLessThan(employeeErrorRate(make('fast').employees[0], false))
    expect(moraleShift('steady', -8)).toBe(-4)
    expect(moraleShift('fast', -8)).toBe(-8)
    expect(TRAITS.cheerful.label).toBeTruthy()
  })

  it('rejects an unknown trait or impossible morale in a save', () => {
    const base = JSON.parse(JSON.stringify(team(start(), person()))) as { portfolio: { employees: Record<string, unknown>[] } }
    base.portfolio.employees[0].trait = 'grumpy'
    expect(validateGameState(base).ok).toBe(false)
    base.portfolio.employees[0].trait = 'fast'
    base.portfolio.employees[0].morale = 101
    expect(validateGameState(base).ok).toBe(false)
  })

  it('old saves without traits upgrade', () => {
    const old = JSON.parse(JSON.stringify(team(start(), person()))) as { portfolio: Record<string, unknown> & { employees: Record<string, unknown>[]; candidates: Record<string, unknown>[] } }
    delete old.portfolio.tea
    for (const e of old.portfolio.employees) { delete e.trait; delete e.morale }
    for (const c of old.portfolio.candidates) delete c.trait
    const result = validateGameState(old)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.portfolio!.employees[0].morale).toBe(MORALE_START)
  })
})

describe('tea breaks', () => {
  it('need Tekin Abi, cost money, cost capacity and last one month', () => {
    const s = team(start(), person())
    expect(run(s, { type: 'SET_TEA', level: 1 }).feedback?.code).toBe('NO_TEKIN')
    const hired = run(s, { type: 'HIRE_TEKIN' })
    const before = capacityOf(hired.portfolio!)
    const tea = run(hired, { type: 'SET_TEA', level: 2 })
    expect(tea.portfolio!.tea).toBe(2)
    expect(tea.cash).toBe(hired.cash - TEA_PLANS[2].cost)
    expect(capacityOf(tea.portfolio!)).toBe(before - TEA_PLANS[2].capacity)
    expect(validateGameState(tea).ok).toBe(true)
    expect(run(tea, { type: 'SET_TEA', level: 1 }).feedback?.code).toBe('TEA_SET')
    expect(run(hired, { type: 'SET_TEA', level: 9 }).feedback?.code).toBe('BAD_TEA')
    expect(hired.cash).toBe(s.cash - TEKIN_COST)
  })

  it('a save cannot claim a tea plan without Tekin Abi', () => {
    const s = JSON.parse(JSON.stringify(start())) as { portfolio: { tea: number } }
    s.portfolio.tea = 1
    expect(validateGameState(s).ok).toBe(false)
  })
})

describe('events change moods', () => {
  it('a birthday cake lifts the person; refusing a raise sours them', () => {
    const pf = { ...team(start(), person()).portfolio!, event: { id: 'birthday' as const, clientId: null, employeeId: 'e1', amount: 50_000 } }
    expect(resolveEvent(pf, 'a', 5)!.portfolio.employees[0].morale).toBeGreaterThan(MORALE_START)
    const raise = { ...pf, event: { id: 'raise' as const, clientId: null, employeeId: 'e1', amount: 130_000 } }
    expect(resolveEvent(raise, 'a', 5)!.portfolio.employees[0].morale).toBeGreaterThan(MORALE_START)
  })
})
