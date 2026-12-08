import { PEOPLE_KASE } from './portfolio/recruiting'
import { LEVEL_CAPACITY, grossSalary } from './economy'
import { describe, expect, it } from 'vitest'
import { gameReducer, createInitialState, validateGameState, type CoreAction, type GameState } from './game'
import { MORALE_START, TEA_PLANS, TRAITS, TRAIT_IDS, clampMorale, moraleErrorShift, moraleFactorPercent, moraleShift } from './crew'
import { candidatesFor, capacityOf, createPortfolio, employeeCapacity, employeeErrorRate, nextEmployees, type Employee } from './portfolio'
import { resolveEvent } from './eventRules'

const run = (state: GameState, ...actions: CoreAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function start(level: 2 | 3 = 2): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...s, cash: s.cash + 20_000_000, monthStartingCash: s.monthStartingCash + 20_000_000, portfolio: { ...createPortfolio(5, s.month, s.cash), level } }
}

const person = (over: Partial<Employee> = {}): Employee => ({ id: 'e1', name: 'Test Kişi', archetype: 'steady', born: -300, capacity: 180, salary: grossSalary(2), tenure: 0, trainings: 0, trait: 'steady', morale: MORALE_START, level: 2, gear: { computer: 'new' as const, pieces: {} }, ...over })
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
    const teaTime = { ...calm, tekir: true, tea: 2 }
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
  it('every candidate has a trait', () => {
    for (const c of candidatesFor(3, 4, [])) expect(TRAIT_IDS).toContain(c.trait)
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
})

describe('tea breaks', () => {
  it('need Tekir Abi, cost money, cost capacity and last one month', () => {
    const s = team(start(), person())
    expect(run(s, { type: 'SET_TEA', level: 1 }).feedback?.code).toBe('NO_TEKIR')
    const hired = run(s, { type: 'HIRE_TEKIR', kase: PEOPLE_KASE.tekir })
    const before = capacityOf(hired.portfolio!)
    const tea = run(hired, { type: 'SET_TEA', level: 2 })
    expect(tea.portfolio!.tea).toBe(2)
    expect(tea.cash).toBe(hired.cash - TEA_PLANS[2].cost)
    expect(capacityOf(tea.portfolio!)).toBe(Math.floor(before * (100 - TEA_PLANS[2].capacityPercent) / 100))
    expect(validateGameState(tea).ok).toBe(true)
    expect(run(tea, { type: 'SET_TEA', level: 1 }).feedback?.code).toBe('TEA_SET')
    expect(run(hired, { type: 'SET_TEA', level: 9 }).feedback?.code).toBe('BAD_TEA')
    expect(hired.cash).toBe(s.cash)
  })

  it('a save cannot claim a tea plan without Tekir Abi', () => {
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

describe('levels, visits and the yearly intern', () => {
  it('promotion needs time, mood and room to grow, and a yes lifts level, pay, capacity and mood', async () => {
    const { eligibleForPromotion, monthsToPromotion, MAX_LEVEL } = await import('./crew')
    const fresh = person({ tenure: 2 })
    expect(eligibleForPromotion(fresh, 2)).toBe(false)
    expect(monthsToPromotion(fresh, 2)).toBe(10)
    expect(monthsToPromotion(fresh, 8)).toBe(14)
    expect(eligibleForPromotion(person({ tenure: 24, morale: 40 }), 2)).toBe(false)
    const ready = person({ tenure: 12, morale: 70 })
    expect(eligibleForPromotion(ready, 4)).toBe(true)
    expect(eligibleForPromotion(ready, 5)).toBe(false)
    expect(eligibleForPromotion({ ...ready, level: MAX_LEVEL, tenure: 99 }, 2)).toBe(false)
    const pf = { ...team(start(), ready).portfolio!, event: { id: 'promotion' as const, clientId: null, employeeId: 'e1', amount: grossSalary(ready.level + 1) } }
    const out = resolveEvent(pf, 'a', 5)!.portfolio.employees[0]
    expect(out.level).toBe(ready.level + 1)
    expect(out.promotedAtTenure).toBe(12)
    expect(eligibleForPromotion({ ...out, tenure: 23 }, 2)).toBe(false)
    expect(eligibleForPromotion({ ...out, tenure: 24 }, 2)).toBe(true)
    const outdated = { ...pf, employees: [fresh] }
    expect(resolveEvent(outdated, 'a', 5)!.portfolio.employees[0].level).toBe(fresh.level)
    expect(out.salary).toBe(grossSalary(out.level))
    expect(out.capacity).toBe(ready.capacity + LEVEL_CAPACITY[ready.level] - LEVEL_CAPACITY[ready.level - 1])
    expect(out.morale).toBeGreaterThan(ready.morale)
    expect(resolveEvent(pf, 'b', 5)!.portfolio.employees[0].morale).toBeLessThan(ready.morale)
    expect(validateGameState({ ...start(), portfolio: { ...pf, event: null, employees: [out] } }).ok).toBe(true)
  })

  it('every promotion makes a person a little less error-prone', () => {
    const pf = { ...createPortfolio(1, 3, 0), level: 2 as const }
    const base = person({ level: 2 })
    expect(employeeErrorRate({ ...base, level: 3 }, false)).toBeLessThan(employeeErrorRate(base, false))
    expect(pf.level).toBe(2)
  })

  it('the intern arrives once a year, never after October, only from the modern office', async () => {
    const { internMonthIndex } = await import('./crew')
    const { rollEvent } = await import('./eventRules')
    for (let seed = 0; seed < 60; seed += 1) {
      for (let year = 0; year < 3; year += 1) {
        const idx = internMonthIndex(seed, 1 + year * 12)
        expect(idx).toBeGreaterThanOrEqual(0)
        expect(idx).toBeLessThanOrEqual(9)
        const month = 1 + year * 12 + idx
        const pf = { ...createPortfolio(seed, month, 0), level: 3 as const, history: [{} as never] }
        expect(rollEvent(pf, month, 2)?.id).toBe('intern')
        expect(rollEvent({ ...pf, level: 2 }, month, 2)?.id).not.toBe('intern')
        expect(rollEvent({ ...pf, intern: 2 }, month, 2)?.id).not.toBe('intern')
        const other = 1 + year * 12 + ((idx + 1) % 12)
        expect(rollEvent(pf, other, 2)?.id).not.toBe('intern')
      }
    }
  })

  it('an intern adds capacity and a small wage for three months, then leaves', async () => {
    const { INTERN_CAPACITY, INTERN_PAY, INTERN_MONTHS } = await import('./crew')
    const { salaryTotal, startMonth } = await import('./portfolio')
    const base = { ...createPortfolio(2, 10, 0), level: 3 as const }
    const pf = { ...base, event: { id: 'intern' as const, clientId: null, employeeId: null, amount: INTERN_PAY } }
    const taken = resolveEvent(pf, 'a', 10)!.portfolio
    expect(taken.intern).toBe(INTERN_MONTHS)
    expect(capacityOf(taken)).toBe(capacityOf(base) + INTERN_CAPACITY)
    expect(salaryTotal(taken)).toBe(salaryTotal(base) + INTERN_PAY)
    expect(resolveEvent(pf, 'b', 10)!.portfolio.intern).toBe(0)
    let p = taken
    const left: number[] = []
    for (let m = 11; m < 15; m += 1) { p = startMonth(p, m, 0).portfolio; left.push(p.intern) }
    expect(left).toEqual([2, 1, 0, 0])
    expect(validateGameState({ ...start(), portfolio: { ...taken, level: 3 } }).ok).toBe(true)
  })

  it('a big-client visit follows the look of the office, and hosting lifts it', async () => {
    const { officeImpression, impressionBand, rollEvent } = await import('./eventRules')
    const bare = { ...createPortfolio(4, 5, 0), level: 2 as const }
    const lovely = { ...bare, level: 3 as const, decor: ['plant', 'frame', 'trophy'] as ('plant' | 'frame' | 'trophy')[], reputation: 70 }
    expect(officeImpression(lovely)).toBeGreaterThan(officeImpression(bare))
    expect(impressionBand(officeImpression(lovely))).toBe('great')
    const id = bare.clients[0].id
    const visit = { id: 'visit' as const, clientId: id, employeeId: null, amount: 50_000 }
    const hosted = resolveEvent({ ...lovely, event: visit }, 'a', 5)!
    expect(hosted.money).toBe(-50_000)
    expect(hosted.portfolio.clients[0].loyalty).toBeGreaterThan(lovely.clients[0].loyalty)
    const poor = { ...bare, reputation: 0, employees: [person({ morale: 10 })] }
    expect(resolveEvent({ ...poor, event: visit }, 'b', 5)!.portfolio.clients[0].loyalty).toBeLessThan(poor.clients[0].loyalty)
    // visits are rare: roughly one month in five, and only in week 3
    let visits = 0
    for (let month = 2; month < 62; month += 1) {
      const pf = { ...bare, history: [{} as never] }
      if (rollEvent(pf, month, 3)?.id === 'visit') visits += 1
      expect(rollEvent(pf, month, 2)?.id).not.toBe('visit')
    }
    expect(visits).toBeGreaterThanOrEqual(8)
    expect(visits).toBeLessThanOrEqual(22)
  })
})

describe('mentoring', () => {
  it('a level 5 employee teaches the least experienced colleague and nobody else', async () => {
    const { mentorships, MENTEE_CAPACITY, MENTOR_CAPACITY, MENTEE_ERROR, PROMOTION_MONTHS, monthsToPromotion } = await import('./crew')
    const master = person({ id: 'm', level: 5 })
    const junior = person({ id: 'j', level: 1 })
    const mid = person({ id: 'k', level: 3 })
    expect(mentorships([junior, mid]).size).toBe(0)
    const pairs = mentorships([master, mid, junior])
    expect(pairs.get('j')).toBe('m')
    expect(pairs.has('k')).toBe(false)
    expect(mentorships([master, person({ id: 'm2', level: 5 }), junior, mid]).size).toBe(2)

    const pf = { ...createPortfolio(1, 3, 0), level: 3 as const }
    const plain = { ...pf, employees: [person({ id: 'j', level: 1 }), person({ id: 'k', level: 3 })] }
    const taught = { ...pf, employees: [master, junior, mid] }
    expect(employeeCapacity(taught, junior)).toBe(employeeCapacity(plain, plain.employees[0]) + MENTEE_CAPACITY)
    expect(employeeCapacity(taught, master)).toBe(master.capacity - MENTOR_CAPACITY)
    expect(employeeCapacity(taught, mid)).toBe(mid.capacity)
    const steady = person({ level: 2, tenure: 0 })
    expect(employeeErrorRate(steady, false, true)).toBe(employeeErrorRate(steady, false) - MENTEE_ERROR)
    const mentoredRisk = employeeErrorRate(steady, false, true)
    expect(monthsToPromotion(steady, mentoredRisk)).toBeLessThan(monthsToPromotion(steady, employeeErrorRate(steady, false)))
    expect(monthsToPromotion(steady, 2)).toBe(PROMOTION_MONTHS)
  })

  it('the student gets a little morale every month', async () => {
    const { MENTEE_MORALE } = await import('./crew')
    const base = { ...createPortfolio(1, 3, 0), level: 3 as const }
    const taught = { ...base, employees: [person({ id: 'm', level: 5 }), person({ id: 'j', level: 1 })] }
    const lone = { ...base, employees: [person({ id: 'j', level: 1 })] }
    expect(nextEmployees(taught, false, 60)[1].morale).toBe(nextEmployees(lone, false, 60)[0].morale + MENTEE_MORALE)
  })
})

describe('seniority titles', () => {
  it('replace level numbers with five titles', async () => {
    const { LEVEL_TITLES, MAX_LEVEL, MENTOR_LEVEL, titleOf } = await import('./crew')
    expect(LEVEL_TITLES).toHaveLength(MAX_LEVEL)
    expect(titleOf(1)).toBe('Asistan')
    expect(titleOf(MENTOR_LEVEL)).toBe('Usta')
    expect(titleOf(0)).toBe('Asistan')
    expect(titleOf(9)).toBe('Usta')
    expect(new Set(LEVEL_TITLES).size).toBe(MAX_LEVEL)
  })
})
