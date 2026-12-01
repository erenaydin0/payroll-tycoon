import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { capacityOf, createPortfolio, salaryTotal, teamErrorRate, upgradeStatus, UPGRADES } from './portfolio'
import {
  DEV_MAX,
  MODULES,
  devLicence,
  moduleTotals,
  DEV_PROMOTION_MONTHS,
  NO_DEV,
  PROGRAM_CAPACITY,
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

function hq(cash = 50_000_000): GameState {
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
    expect(status.spec).toEqual(UPGRADES[5])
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

  it('a finished program adds capacity, cuts errors, costs upkeep and replaces the bought software', () => {
    const s = hq()
    const base = s.portfolio!
    const done = { ...base, dev: { ...NO_DEV, points: PROGRAM_POINTS, started: true } }
    expect(capacityOf(done) - capacityOf(base)).toBe(PROGRAM_CAPACITY)
    expect(teamErrorRate(base) - teamErrorRate(done)).toBeGreaterThanOrEqual(Math.min(PROGRAM_ERROR, teamErrorRate(base) - 1))
    expect(salaryTotal(done)).toBe(PROGRAM_MAINTENANCE)
    const owned = { ...base, perks: ['software' as const] }
    expect(capacityOf({ ...owned, dev: done.dev }) - capacityOf(owned)).toBe(PROGRAM_CAPACITY - 3)
  })

  it('programmers move up a level after long service and more points shorten the project', () => {
    let dev = { ...NO_DEV, started: true, team: [{ id: 'a', name: 'A', level: 1, tenure: 0 }] }
    for (let i = 0; i < DEV_PROMOTION_MONTHS; i += 1) dev = advanceDev(dev)
    expect(dev.team[0].level).toBe(2)
    const strong = { ...dev, team: [...dev.team, { id: 'b', name: 'B', level: 5, tenure: 0 }] }
    expect(monthsLeft(strong)!).toBeLessThan(monthsLeft(dev)!)
    expect(teamPoints(strong)).toBeGreaterThan(teamPoints(dev))
  })

  it('validates saves and migrates portfolios without the field', () => {
    const s = hq()
    const c = devCandidatesFor(s.portfolio!.seed, s.month, [])[0]
    const withDev = run(s, { type: 'HIRE_DEV', candidateId: c.id })
    expect(validateGameState(JSON.parse(JSON.stringify(withDev))).ok).toBe(true)
    const old = JSON.parse(JSON.stringify(s)) as { portfolio: Record<string, unknown> }
    delete old.portfolio.dev
    const migrated = validateGameState(old)
    expect(migrated.ok).toBe(true)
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
    expect(capacityOf(withModule) - capacityOf(base)).toBe(MODULES.leave.capacity)
    expect(moduleTotals({ modules: ['mobile', 'portal'] }).licence).toBe(MODULES.mobile.licence)
    expect(devLicence({ ...NO_DEV, points: PROGRAM_POINTS, modules: ['mobile'] })).toBeGreaterThan(devLicence({ ...NO_DEV, points: PROGRAM_POINTS }))
    expect(validateGameState(JSON.parse(JSON.stringify({ ...s, portfolio: withModule }))).ok).toBe(true)
  })

  it('old saves without modules are upgraded', () => {
    const s = hq()
    const old = JSON.parse(JSON.stringify(s)) as { portfolio: { dev: Record<string, unknown> } }
    delete old.portfolio.dev.modules
    delete old.portfolio.dev.module
    expect(validateGameState(old).ok).toBe(true)
  })
})
