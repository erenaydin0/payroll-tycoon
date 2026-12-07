import { describe, expect, it } from 'vitest'
import { LICENCE, OFFICES, OWN_PROGRAM_MULTIPLIER, MODULE_CAPACITY_PERCENT } from './economy'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { capacityOf, createPortfolio, licenceTotal, startMonth, salaryTotal, teamErrorRate, upgradeStatus } from './portfolio'
import {
  DEV_MAX,
  MODULES,
  devLicence,
  moduleTotals,
  DEV_PROMOTION_MONTHS,
  NO_DEV,
  devMaintenance,
  PROGRAM_COST,
  PROGRAM_ERROR,
  PROGRAM_MAINTENANCE,
  PROGRAM_POINTS,
  advanceDev,
  devCandidatesFor,
  devSalary,
  isValidDevOffice,
  monthsLeft,
  programDone,
  teamPoints,
} from './dev'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

function hq(cash = PROGRAM_COST * 2): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio: { ...createPortfolio(9, s.month, s.cash), level: 5 } }
}

describe('level 5: software office', () => {
  it('candidates are stable for a month and a hire leaves the list', () => {
    const a = devCandidatesFor(9, 5, [])
    expect(a).toEqual(devCandidatesFor(9, 5, []))
    expect(a.length).toBeGreaterThanOrEqual(2)
    expect(devCandidatesFor(9, 5, [a[0].id]).some((c) => c.id === a[0].id)).toBe(false)
  })

  it('moving to level 5 needs its own conditions', () => {
    const s = hq()
    const status = upgradeStatus({ ...s.portfolio!, level: 4 }, 1_000_000)
    expect(status.target).toBe(5)
    expect(status.spec).toEqual(OFFICES[5])
    expect(status.ready).toBe(false)
    expect(upgradeStatus(s.portfolio!, 99_999_999).target).toBeNull()
  })

  it('hires, pays salaries and refuses a full or distant office', () => {
    const s = hq()
    const c = devCandidatesFor(s.portfolio!.seed, s.month, [])[0]
    const hired = run(s, { type: 'HIRE_DEV', candidateId: c.id })
    expect(hired.portfolio!.dev.team).toHaveLength(1)
    expect(salaryTotal(hired.portfolio!)).toBe(devSalary(c))
    expect(run(hired, { type: 'HIRE_DEV', candidateId: c.id }).feedback?.code).toBe('UNKNOWN_CANDIDATE')
    const low = { ...s, portfolio: { ...s.portfolio!, level: 4 as const } }
    expect(run(low, { type: 'HIRE_DEV', candidateId: c.id }).feedback?.code).toBe('LEVEL_REQUIRED')
  })

  it('the project needs a programmer and the start fee, then runs until done', () => {
    let s = hq()
    expect(run(s, { type: 'START_PROGRAM' }).feedback?.code).toBe('NO_DEVS')
    const c = devCandidatesFor(s.portfolio!.seed, s.month, [])[0]
    s = run(s, { type: 'HIRE_DEV', candidateId: c.id })
    const cash = s.cash
    s = run(s, { type: 'START_PROGRAM' })
    expect(s.cash).toBe(cash - PROGRAM_COST)
    expect(run(s, { type: 'START_PROGRAM' }).feedback?.code).toBe('PROGRAM_STARTED')
    let dev = s.portfolio!.dev
    expect(monthsLeft(dev)).toBeGreaterThan(0)
    for (let i = 0; i < 80 && !programDone(dev); i += 1) dev = advanceDev(dev)
    expect(programDone(dev)).toBe(true)
    expect(dev.points).toBe(PROGRAM_POINTS)
  })

  it('a finished program doubles capacity, cuts errors and replaces the subscription', () => {
    const base = hq().portfolio!
    const done = { ...base, dev: { ...NO_DEV, points: PROGRAM_POINTS, started: true } }
    expect(capacityOf(done)).toBe(capacityOf(base) * OWN_PROGRAM_MULTIPLIER)
    expect(teamErrorRate(base) - teamErrorRate(done)).toBe(Math.min(PROGRAM_ERROR, teamErrorRate(base) - 1))
    expect(salaryTotal(done)).toBe(0)
    expect(licenceTotal(done)).toBe(LICENCE.excel / 2)
    expect(devMaintenance(done.dev)).toBe(PROGRAM_MAINTENANCE)

    const compiling = { ...base, program: true, dev: { ...done.dev, points: PROGRAM_POINTS - 1, team: [{ id: 'd', name: 'Dev', level: 1, tenure: 0 }] } }
    const next = startMonth(compiling, 3, 0).portfolio
    expect(programDone(next.dev)).toBe(true)
    expect(next.program).toBe(false)
  })

  it('programmers move up a level after long service and more points shorten the project', () => {
    let dev = { ...NO_DEV, started: true, team: [{ id: 'a', name: 'A', level: 1, tenure: 0 }] }
    for (let i = 0; i < DEV_PROMOTION_MONTHS; i += 1) dev = advanceDev(dev)
    expect(dev.team[0].level).toBe(2)
    const strong = { ...dev, team: [...dev.team, { id: 'b', name: 'B', level: 5, tenure: 0 }] }
    expect(monthsLeft(strong)!).toBeLessThan(monthsLeft(dev)!)
    expect(teamPoints(strong)).toBeGreaterThan(teamPoints(dev))
  })

  it('validates saves', () => {
    const s = hq()
    const c = devCandidatesFor(s.portfolio!.seed, s.month, [])[0]
    const withDev = run(s, { type: 'HIRE_DEV', candidateId: c.id })
    expect(validateGameState(JSON.parse(JSON.stringify(withDev))).ok).toBe(true)
    expect(isValidDevOffice({ ...NO_DEV, team: new Array(DEV_MAX + 1).fill({ id: 'x', name: 'x', level: 1, tenure: 0 }) }, 5)).toBe(false)
    expect(isValidDevOffice({ ...NO_DEV, team: [{ id: 'x', name: 'x', level: 1, tenure: 0 }] }, 4)).toBe(false)
  })

  it('modules wait for the program, run one at a time and add their effects', () => {
    let s = hq()
    const c = devCandidatesFor(s.portfolio!.seed, s.month, [])[0]
    s = run(s, { type: 'HIRE_DEV', candidateId: c.id })
    expect(run(s, { type: 'START_MODULE', moduleId: 'leave' }).feedback?.code).toBe('PROGRAM_FIRST')
    s = { ...s, portfolio: { ...s.portfolio!, dev: { ...s.portfolio!.dev, points: PROGRAM_POINTS, started: true } } }
    const cash = s.cash
    s = run(s, { type: 'START_MODULE', moduleId: 'leave' })
    expect(s.cash).toBe(cash - MODULES.leave.cost)
    expect(run(s, { type: 'START_MODULE', moduleId: 'overtime' }).feedback?.code).toBe('MODULE_BUSY')
    let dev = s.portfolio!.dev
    for (let i = 0; i < 60 && dev.module; i += 1) dev = advanceDev(dev)
    expect(dev.modules).toEqual(['leave'])
    const base = { ...s.portfolio!, dev: { ...s.portfolio!.dev, module: null, modules: [] } }
    const withModule = { ...base, dev }
    expect(capacityOf(withModule) - capacityOf(base)).toBe(capacityOf(base) * MODULE_CAPACITY_PERCENT / 100)
    expect(moduleTotals({ modules: ['mobile', 'portal'] }).licence).toBe(MODULES.mobile.licence)
    expect(devLicence({ ...NO_DEV, points: PROGRAM_POINTS, modules: ['mobile'] })).toBeGreaterThan(devLicence({ ...NO_DEV, points: PROGRAM_POINTS }))
    expect(validateGameState(JSON.parse(JSON.stringify({ ...s, portfolio: withModule }))).ok).toBe(true)
  })
})
